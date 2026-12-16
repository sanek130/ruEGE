import { createHash, randomUUID, randomInt } from 'node:crypto';
import { Router } from 'express';
import { lessons } from '../seed/lessons.js';
import { DrillStat, PracticeStat, QuizReview } from '../models/index.js';
import { taskMeta } from '../../shared/subjects/index.js';
import { DRILL_CATEGORY_BY_ID, stressPool, stressDrillPool, ruleDrillPool, practicePool } from '../lib/drillbank.js';
import { wrap } from '../lib/util.js';
import { requireAuth } from '../lib/auth.js';

const issued = new Map();
const keyFor = (req) => req.user ? 'u:' + req.user._id : 'g:' + req.guestKey;
const identity = (q) => createHash('sha256').update(JSON.stringify([q.context, q.q, q.correct])).digest('hex');
const sh = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const stress = () => stressPool().flatMap(({ word, form }) => {
  if (word.includes('ё') || form.toLowerCase() !== word) return [];
  const alternatives = [...word].flatMap((c, i) => /[аеёиоуыэюя]/.test(c) ? [word.slice(0, i) + c.toUpperCase() + word.slice(i + 1)] : [])
    .filter((alt) => alt !== form);
  return alternatives.length ? [[word, 'Выберите правильное ударение.', form, ...alternatives.slice(0, 2), ...(alternatives.length === 1 ? [null] : []), 'Нормативное ударение — ' + form + '.']] : [];
});

const ruleExtras = {
  13: [
    ['Когда НЕ с глаголом пишется слитно?', 'Если глагол без НЕ не употребляется: негодовать.', 'Когда глагол имеет приставку.', 'В любом повелительном предложении.', 'Когда после глагола есть дополнение.'],
    ['В каком случае НЕ с наречием на -о пишется раздельно?', 'При противопоставлении с А: не высоко, а низко.', 'Когда слово заменяется синонимом без НЕ.', 'Во всех случаях перед гласной буквой.', 'В любом простом предложении.'],
  ],
  14: [
    ['Когда «ТО ЖЕ» пишется раздельно?', 'Когда «то» — местоимение, а «же» — частица.', 'Когда слово по смыслу равно союзу «и».', 'Если выражение стоит в начале предложения.', 'Когда можно заменить всё сочетание словом «также».'],
  ],
  15: [
    ['Как пишутся суффиксы -ЕНН- и -ОНН-?', 'С двумя Н: соломенный, революционный.', 'С одной Н, если слово стоит перед существительным.', 'С одной Н, если существительное одушевлённое.', 'Всегда с одной Н.'],
  ],
};

export function quizRouter(mode) {
  const router = Router();
  router.use(requireAuth);
  const rules = mode === 'drill';
  const nFor = (item) => Number(item) || (rules ? DRILL_CATEGORY_BY_ID[item]?.n : 0);
  const lessonPrompts = (n, statements, practice) => [
    { context: '', content: ['Выберите верное утверждение.', ...statements] },
    ...(ruleExtras[n] || []).map((content) => ({ context: '', content })),
    ...practice.slice(0, 2).map(([context, , , , , reason]) => ({
      context, content: ['Какое объяснение подходит к примеру?', reason, ...statements.slice(1)],
    })),
  ];
  const title = Object.keys(lessons).map(Number).map((n) => ({
    n, id: String(n), title: taskMeta('russian', n).title,
    count: rules ? lessonPrompts(n, lessons[n][1], lessons[n].slice(2)).length : lessons[n].length - 2,
  }));
  router.get(rules ? '/categories' : '/meta', (req, res) => res.json(title));
  function questionPool(n) {
    if (!Object.hasOwn(lessons, n)) return [];
    const [notes, statements, ...practice] = lessons[n];
    const lessonDrill = lessonPrompts(n, statements, practice).map(({ context, content: [q, correct, ...wrong] }, i) => ({
      context, q, correct, options: [correct, ...wrong], explain: i ? correct : notes,
    }));
    const lessonPractice = (n === 4 ? [...practice, ...stress()] : practice).map(([context, q, correct, first, second, explain]) => ({
      context, q, correct, options: [correct, first, second].filter(Boolean), explain,
    }));
    const questions = rules
      ? [...(n === 4 ? stressDrillPool() : []), ...ruleDrillPool(n), ...practicePool(n), ...lessonDrill]
      : [...practicePool(n), ...lessonPractice];
    // Дедупликация: по содержимому вопроса и — для бесконтекстных — по формулировке,
    // чтобы два правила не давали одинаковый вопрос с разными ответами.
    const seen = new Set();
    const seenQ = new Set();
    const unique = questions.filter((q) => {
      if (!q.options.includes(q.correct)) return false;
      const k = identity(q);
      if (seen.has(k)) return false;
      seen.add(k);
      if (!q.context) {
        if (seenQ.has(q.q)) return false;
        seenQ.add(q.q);
      }
      return true;
    });
    return unique.map((q, variant) => ({ ...q, key: identity(q), variant }));
  }

  router.get('/:item/next', wrap(async (req, res) => {
    const n = nFor(req.params.item);
    const pool = questionPool(n);
    if (!pool.length) return res.status(404).json({ error: 'Такого задания нет' });
    const owner = keyFor(req);
    const keys = new Set(await QuizReview.distinct('key', { owner, mode, n }));
    const wrong = pool.filter((q) => keys.has(q.key));
    const review = req.query.review === '1';
    const source = review ? wrong : pool;
    res.set('Cache-Control', 'no-store');
    if (!source.length) return res.json({ reviewCount: 0 });
    const candidates = source.length > 1 ? source.filter((q) => q.variant !== Number(req.query.previous)) : source;
    const picked = candidates[randomInt(candidates.length)];
    const { key, correct, explain, options, notes, details, ...pub } = picked;
    const id = randomUUID();
    const order = sh(options.map((_, i) => i));
    const mixed = order.map((i) => options[i]);
    const mixedNotes = notes ? order.map((i) => notes[i]) : null;
    issued.set(id, { n, mode, owner, key, answer: mixed.indexOf(correct), answerText: correct, explain, count: mixed.length, notes: mixedNotes, details: details || null });
    if (issued.size > 5000) issued.delete(issued.keys().next().value);
    res.json({
      [rules ? 'question' : 'exercise']: { id, kind: 'choice', ...pub, options: mixed },
      reviewCount: wrong.length,
    });
  }));
  router.post('/:item/answer', wrap(async (req, res) => {
    const n = nFor(req.params.item);
    const id = rules ? req.body?.qid : req.body?.id;
    const chosen = rules ? req.body?.chosen : req.body?.given;
    const item = issued.get(id);
    if (!item || item.owner !== keyFor(req) || item.mode !== mode || item.n !== n) return res.status(400).json({ error: 'Упражнение устарело. Откройте следующее.' });
    if (!Number.isInteger(chosen) || chosen < 0 || chosen >= item.count) return res.status(400).json({ error: 'Выберите один из вариантов' });
    issued.delete(id);
    const ok = chosen === item.answer;
    const match = { owner: item.owner, mode, n };
    let reviewCount;
    try {
      if (ok) await QuizReview.deleteOne({ ...match, key: item.key });
      else await QuizReview.updateOne({ ...match, key: item.key }, { $setOnInsert: { ...match, key: item.key } }, { upsert: true });
      const remaining = new Set(await QuizReview.distinct('key', match));
      reviewCount = questionPool(n).filter(({ key }) => remaining.has(key)).length;
      if (req.user && rules) {
        await DrillStat.findOneAndUpdate({ user: req.user._id, cat: String(n) }, [
          { $set: { answered: { $add: [{ $ifNull: ['$answered', 0] }, 1] }, correct: { $add: [{ $ifNull: ['$correct', 0] }, Number(ok)] }, streak: ok ? { $add: [{ $ifNull: ['$streak', 0] }, 1] } : 0 } },
          { $set: { bestStreak: { $max: [{ $ifNull: ['$bestStreak', 0] }, '$streak'] } } },
        ], { upsert: true, updatePipeline: true });
      } else if (req.user) {
        await PracticeStat.findOneAndUpdate({ user: req.user._id, n }, { $inc: { answered: 1, correct: Number(ok) } }, { upsert: true });
      }
    } catch (error) {
      issued.set(id, item);
      throw error;
    }
    res.json({ ok, answer: item.answer, answerText: item.answerText, explain: item.explain, reviewCount, optionNotes: item.notes, details: item.details });
  }));
  return router;
}
