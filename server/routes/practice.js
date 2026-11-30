// «Нарешка теории»: бесконечная отработка под каждый номер задания.
// GET /practice/:n/next — очередное упражнение с механикой под номер задания.
// POST /practice/:n/answer — проверка; для каждого типа своя логика.
//
// Если по номеру ещё нет задания с подтверждённым эталоном, отдаём вопрос на
// узнавание правила: нарешка остаётся бесконечной в любом случае.
import { Router } from 'express';
import { tasksByN, solvedByN, rulesByN, firstSentence } from '../lib/drillbank.js';
import { scoreAnswer } from '../../shared/scoring.js';
import { taskMeta } from '../../shared/subjects/index.js';
import { PracticeStat, User } from '../models/index.js';
import { requireAuth } from '../lib/auth.js';

const router = Router();
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);
const uid = () => Math.random().toString(36).slice(2, 10);

const ISSUED = new Map();
function remember(q) { ISSUED.set(q.id, q); if (ISSUED.size > 5000) ISSUED.delete(ISSUED.keys().next().value); }

const META = {
  2: { title: 'Лексическое значение', hint: 'Выберите номер значения.' },
  3: { title: 'Стили речи', hint: 'Отметьте верные характеристики.' },
  4: { title: 'Ударение', hint: 'Найдите вариант с верным ударением.' },
  5: { title: 'Паронимы', hint: 'Выберите слово, которое подходит по смыслу.' },
  6: { title: 'Лексические нормы', hint: 'Найдите лишнее слово или нарушение сочетаемости.' },
  7: { title: 'Морфологические нормы', hint: 'Найдите ошибку в образовании формы слова.' },
  8: { title: 'Синтаксические нормы', hint: 'Соотнесите ошибку и предложение.' },
  9: { title: 'Корни', hint: 'Определите тип корня и гласную.' },
  10: { title: 'Приставки', hint: 'Выберите пропущенную букву.' },
  11: { title: 'Суффиксы', hint: 'Выберите пропущенную букву.' },
  12: { title: 'Окончания', hint: 'Выберите букву в окончании или суффиксе.' },
  13: { title: 'НЕ и НИ', hint: 'Слитно или раздельно?' },
  14: { title: 'Слитно/раздельно/дефис', hint: 'Определите написание слова.' },
  15: { title: 'Н и НН', hint: 'Выберите Н или НН в каждой позиции.' },
  16: { title: 'Однородные и ССП', hint: 'Отметьте варианты с одной запятой.' },
  17: { title: 'Обособление', hint: 'Отметьте позиции с запятой.' },
  18: { title: 'Вводные слова', hint: 'Отметьте позиции с запятой.' },
  19: { title: 'СПП', hint: 'Отметьте позиции с запятой.' },
  20: { title: 'Разные связи', hint: 'Отметьте позиции с запятой.' },
  21: { title: 'Пунктуация', hint: 'Найдите предложения с одинаковой пунктуацией.' },
  22: { title: 'Средства выразительности', hint: 'Соотнесите фрагмент и термин.' },
  23: { title: 'Содержание текста', hint: 'Отметьте верные утверждения.' },
  24: { title: 'Главная информация', hint: 'Отметьте верные утверждения.' },
  25: { title: 'Лексика', hint: 'Ответьте на вопрос по тексту.' },
  26: { title: 'Средства связи', hint: 'Выберите номера предложений.' },
};

// Тип упражнения по номеру: задание целиком (task) или узнавание правила (rules).
const KIND = {
  2: 'task', 3: 'task', 5: 'task', 6: 'task', 7: 'task', 8: 'task',
  9: 'task', 10: 'task', 11: 'task', 12: 'task', 13: 'task', 14: 'task', 15: 'task',
  16: 'task', 17: 'task', 18: 'task', 19: 'task', 20: 'task', 21: 'task',
  22: 'task', 23: 'task', 24: 'task', 25: 'task', 26: 'task', 4: 'task',
};

function taskExercise(n) {
  const list = solvedByN(n);
  if (!list.length) return null;
  const t = pick(list);
  return {
    id: uid(), n, kind: 'task', taskId: String(t._id),
    answer: t.answer, answerType: t.answerType, explain: t.explanation || '',
  };
}

// Вопрос на узнавание правила — резерв для номеров без подтверждённых ответов.
function ruleQuiz(n) {
  const list = rulesByN(n).filter((r) => !firstSentence(r.text).toLowerCase().includes(r.title.toLowerCase().slice(0, 8)));
  if (!list.length) return null;
  const right = pick(list);
  const neighbours = shuffle(rulesByN().filter((r) => r.n !== n && Math.abs(r.n - n) <= 4 && r.title !== right.title));
  const distractors = [];
  for (const r of neighbours) if (!distractors.includes(r.title)) distractors.push(r.title);
  const options = shuffle([right.title, ...distractors.slice(0, 3)]);
  if (options.length < 4) return null;
  return {
    id: uid(), n, kind: 'rules',
    q: `Как называется правило?\n\n«${firstSentence(right.text)}»`,
    options, answer: options.indexOf(right.title),
    explain: `**${right.title}** (задание ${n}). ${right.text.slice(0, 700)}`,
  };
}

export function buildExercise(n) {
  if (!META[n]) return null;
  return taskExercise(n) || ruleQuiz(n);
}

router.get('/meta', (req, res) => res.json(Object.entries(META).map(([n, m]) => ({
  n: Number(n), ...m, count: tasksByN(Number(n)).length, solved: solvedByN(Number(n)).length,
}))));

router.get('/:n/next', (req, res) => {
  const n = Number(req.params.n);
  const ex = buildExercise(n);
  if (!ex) return res.status(404).json({ error: 'Нет упражнений для этого номера' });
  remember(ex);
  const { answer, explain, ...pub } = ex;
  res.json({ exercise: pub });
});

router.post('/:n/answer', requireAuth, async (req, res) => {
  const n = Number(req.params.n);
  const { id, given } = req.body || {};
  const ex = ISSUED.get(id);
  if (!ex) return res.status(400).json({ error: 'Упражнение устарело, начните заново' });
  const meta = taskMeta('russian', n) || {};
  let ok = false;
  if (ex.kind === 'rules') ok = Number(given) === Number(ex.answer);
  else if (ex.taskId) {
    const r = scoreAnswer({ answer: ex.answer, answerType: ex.answerType || meta.answer, max: meta.max ?? 1, n, auto: meta.auto }, String(given ?? ''));
    ok = r.correct;
  } else {
    const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, '');
    ok = norm(given) === norm(ex.answer);
  }
  ISSUED.delete(id);
  const stat = await PracticeStat.findOneAndUpdate(
    { user: req.user._id, n }, { $inc: { answered: 1, correct: ok ? 1 : 0 } }, { upsert: true, new: true },
  );
  res.json({
    ok, answer: ex.answer, explain: ex.explain,
    answered: stat.answered, correct: stat.correct,
    accuracy: Math.round((stat.correct / Math.max(1, stat.answered)) * 100),
  });
});

export default router;