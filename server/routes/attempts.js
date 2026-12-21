import { Router } from 'express';
import { Attempt, Variant, Assignment, Klass, Mistake, User, isId } from '../models/index.js';
import { isAdmin, isTeacher, requireAuth } from '../lib/auth.js';
import { publicTask } from '../lib/present.js';
import { wrap, fail, clampStr } from '../lib/util.js';
import { diagnosticSummary, skillGroups } from '../../shared/preparation.js';
import { scoreAnswer } from '../../shared/scoring.js';
import { getSubject, getAnySubject, taskMeta, toSecondary } from '../../shared/subjects/index.js';
import { touchStreak, recordResult } from '../lib/progress.js';
import {
  findVariantAny, findTaskAny, getTasksByIds, attachStats,
  sampleTasksCombined,
} from '../lib/catalog.js';

import { selectStudy } from '../lib/study-facets.js';
import { studyOwner, studyPool, studyProgress, matchesProgress, trainingSet, similarTasks, STUDY_STATUSES } from '../lib/study.js';

const r = Router();
// Регистрация обязательна: весь прогресс привязан к аккаунту
r.use(requireAuth);

function isOwner(req, a) {
  if (a.user) return req.user && String(a.user) === String(req.user._id);
  return a.guestKey && a.guestKey === req.guestKey;
}

async function canView(req, a) {
  if (isOwner(req, a)) return 'owner';
  if (!req.user) return false;
  if (isAdmin(req.user)) return 'teacher';
  if (a.assignment) {
    const as = await Assignment.findById(a.assignment).select('teacher');
    if (as && String(as.teacher) === String(req.user._id)) return 'teacher';
  }
  if (a.variant) {
    const v = await findVariantAny(a.variant);
    const aid = v?.author?._id || v?.author;
    if (aid && String(aid) === String(req.user._id)) return 'teacher';
  }
  if (isTeacher(req.user) && a.user) {
    const k = await Klass.exists({ teacher: req.user._id, students: a.user });
    if (k) return 'teacher';
  }
  return false;
}

export function scoreItem(item, task) {
  const meta = taskMeta(task.subject, task.n) || {};
  // Задание без проверенного эталона ответа: не оцениваем как ошибку.
  const unverified = (task.answerStatus && task.answerStatus !== 'ok') || !String(task.answer ?? '').length;
  if (unverified && (task.answerType || meta.answer) !== 'essay') {
    item.pending = true;
    item.correct = false;
    item.score = 0;
    item.max = meta.max ?? 1;
    return;
  }
  if ((task.answerType || meta.answer) === 'essay') {
    // Без выставленных критериев эссе не оценивается: pending исключает его
    // и из баллов попытки, и из статистики до проверки учителем.
    item.pending = !item.essay;
    const sum = item.essay ? Object.values(item.essay).reduce((s, x) => s + (Number(x) || 0), 0) : 0;
    item.score = Math.min(meta.max ?? 22, sum);
    item.max = meta.max ?? 22;
    item.correct = item.score >= item.max;
    return;
  }
  const res = scoreAnswer({ answer: task.answer, answerType: task.answerType || meta.answer, max: meta.max ?? 1, n: task.n, auto: meta.auto }, item.answer);
  item.score = res.score; item.max = res.max; item.correct = res.correct;
}

function recompute(a) {
  // Спорные задания (эталон ещё проверяется) не входят ни в числитель, ни в
  // знаменатель: иначе «0 из 30» вместо «0 из 3» — ученик видит провал там,
  // где половина заданий просто не оценивается.
  const counted = a.items.filter((it) => !it.pending);
  a.primary = counted.reduce((s, it) => s + (it.score || 0), 0);
  a.maxPrimary = counted.reduce((s, it) => s + (it.max || 0), 0);
  const subj = getSubject(a.subject);
  a.secondary = a.fullExam ? toSecondary(subj, a.primary) : Math.round((a.primary / Math.max(1, a.maxPrimary)) * 100);
}

async function qualifyInvite(attempt) {
  if (!attempt.user || attempt.status !== 'finished' || !attempt.items.some((item) => item.checked && !item.pending && item.answer)) return;
  await User.updateOne({ _id: attempt.user, invitedBy: { $exists: true, $ne: null }, inviteQualifiedAt: null },
    { $set: { inviteQualifiedAt: attempt.finishedAt || new Date() } });
}

async function present(req, a, role) {
  const map = await getTasksByIds(a.items.map((it) => it.task));
  const tasks = [...map.values()];
  await attachStats(tasks);
  const byId = Object.fromEntries(tasks.map((t) => [String(t._id), t]));
  let showAnswers = a.status === 'finished' && a.settings?.showAnswers !== false;
  if (a.assignment && a.status === 'finished') {
    const as = await Assignment.findById(a.assignment).select('settings deadline');
    if (as?.settings?.showAnswers === 'never') showAnswers = false;
    if (as?.settings?.showAnswers === 'after_deadline' && as.deadline && as.deadline > new Date()) showAnswers = false;
  }
  if (role === 'teacher') showAnswers = true;
  return {
    attempt: {
      _id: a._id, kind: a.kind, mode: a.mode, title: a.title, status: a.status, subject: a.subject, endless: a.endless,
      variant: a.variant, assignment: a.assignment, settings: a.settings,
      primary: a.primary, secondary: a.secondary, maxPrimary: a.maxPrimary, fullExam: a.fullExam,
      startedAt: a.startedAt, finishedAt: a.finishedAt, user: a.user,
      events: role === 'teacher' ? a.events : undefined,
      items: a.items.map((it) => {
        const reveal = showAnswers || (it.checked && a.kind !== 'exam');
        return {
          task: publicTask(byId[String(it.task)], { reveal }) || { _id: it.task, n: it.n, missing: true },
          n: it.n, answer: it.answer, state: it.state, solutionMethod: it.solutionMethod, checked: it.checked, pending: !!it.pending,
          correct: it.pending ? undefined : ((reveal || a.status === 'finished') ? it.correct : undefined),
          secondsSpent: it.secondsSpent,
          score: (reveal || a.status === 'finished') ? it.score : undefined,
          max: it.max, hints: it.hints, rules: it.rules, essay: it.essay,
        };
      }),
    },
    role,
  };
}

// Создать (или продолжить) попытку
r.post('/', wrap(async (req, res) => {
  const b = req.body || {};
  const owner = studyOwner(req);
  // Предмет берётся из запроса (клиент передаёт выбранный предмет), по умолчанию русский.
  const subject = (b.subject && getSubject(b.subject)) ? b.subject : 'russian';
  let doc = { ...owner, subject, settings: { timeLimit: 0, allowHints: true, allowRules: true, showAnswers: true } };
  let taskList = [];

  if (b.assignment) {
    if (!req.user) fail(401, 'Чтобы выполнить работу учителя, войдите в аккаунт');
    const as = await Assignment.findById(b.assignment);
    const v = as?.variant ? await findVariantAny(as.variant) : null;
    if (!as || !v) fail(404, 'Работа не найдена');
    const k = as.class ? await Klass.findById(as.class).select('students teacher') : null;
    const member = k && (k.students.some((s) => String(s) === String(req.user._id)) || String(k.teacher) === String(req.user._id));
    const viaLink = as.link && b.assignmentLink === as.link;
    if (!member && !viaLink) fail(403, 'Вы не состоите в этом классе');
    const existing = await Attempt.findOne({ user: req.user._id, assignment: as._id, status: 'active' });
    if (existing) return res.json(await present(req, existing, 'owner'));
    Object.assign(doc, { variant: v._id, assignment: as._id, kind: v.kind, title: as.title || v.title, subject: v.subject });
    doc.settings = { timeLimit: v.settings?.timeLimit || 0, allowHints: as.settings.allowHints, allowRules: as.settings.allowRules, showAnswers: as.settings.showAnswers !== 'never' };
    const map = await getTasksByIds(v.tasks || []);
    taskList = (v.tasks || []).map((id) => map.get(String(id))).filter(Boolean);
  } else if (b.diagnostic === true) {
    const existing = await Attempt.findOne({ ...owner, mode: 'diagnostic', status: 'active' }).sort({ startedAt: -1 });
    if (existing) return res.json(await present(req, existing, 'owner'));
    const pool = await studyPool({ countReady: true, subject });
    const quotas = [3, 2, 2, 2, 2, 4, 3];
    for (const [index, [, ns]] of skillGroups.slice(0, -1).entries()) {
      const group = pool.filter((task) => ns.includes(task.n) && (!task.passage || (task.passage.body?.length ?? Infinity) <= 1200));
      const selected = [];
      for (const difficulty of [1, 2, 3]) {
        selected.push(...trainingSet(group.filter((task) => task.difficulty === difficulty), null, 1));
      }
      const top = selected.slice(0, quotas[index]);
      const ids = new Set(top.map((task) => String(task._id)));
      taskList.push(...top, ...trainingSet(group.filter((task) => !ids.has(String(task._id))), null, quotas[index] - top.length));
    }
    if (taskList.length < 15) fail(503, 'Для диагностики пока недостаточно заданий');
    Object.assign(doc, { kind: 'exam', mode: 'diagnostic', subject, title: 'Входная диагностика' });
    Object.assign(doc.settings, { allowHints: false, allowRules: false });
  } else if (b.shortExam === 'mini' || b.shortExam === 'speed') {
    const pool = await studyPool({ countReady: true, subject });
    const count = b.shortExam === 'mini' ? 12 : 10;
    const seen = new Set();
    taskList = trainingSet(pool.filter((task) => !task.passage), null, pool.length).filter((task) => {
      if (seen.has(task.n)) return false;
      seen.add(task.n);
      return true;
    }).slice(0, count);
    Object.assign(doc, { kind: 'exam', mode: b.shortExam, title: b.shortExam === 'mini' ? 'Мини-вариант' : 'Вариант на скорость' });
    Object.assign(doc.settings, { timeLimit: b.shortExam === 'mini' ? 20 : 10, allowHints: false, allowRules: false });
  } else if (b.variant) {
    const v = await findVariantAny(b.variant);
    if (!v) fail(404, 'Вариант не найден');
    const authorId = v.author?._id || v.author;
    const mine = req.user && (String(authorId) === String(req.user._id) || isAdmin(req.user));
    if (v.visibility === 'private' && !mine) fail(403, 'Этот вариант доступен только по заданию учителя');
    const practice = b.variantPractice === true && v.kind === 'exam' && v.visibility === 'public';
    const existing = await Attempt.findOne({ ...owner, variant: v._id, assignment: null, status: 'active',
      mode: practice ? 'exam-practice' : { $ne: 'exam-practice' } });
    if (existing && !b.restart) return res.json(await present(req, existing, 'owner'));
    Object.assign(doc, { variant: v._id, kind: v.kind, title: v.title, subject: v.subject });
    doc.settings = { timeLimit: v.settings?.timeLimit || 0, allowHints: v.settings?.allowHints !== false, allowRules: v.settings?.allowRules !== false, showAnswers: true };
    const map = await getTasksByIds(v.tasks || []);
    taskList = (v.tasks || []).map((id) => map.get(String(id))).filter(Boolean);
    if (practice) {
      Object.assign(doc, { kind: 'training', mode: 'exam-practice', title: v.title + ' · тренировка' });
      Object.assign(doc.settings, { timeLimit: 0, allowHints: true, allowRules: true });
    }
    if (!v.seedKey) await Variant.updateOne({ _id: v._id }, { $inc: { attemptsCount: 1 } });
  } else if (b.quick === 5 || b.quick === 15) {
    const [pool, progress] = await Promise.all([studyPool({ countReady: true, subject }), studyProgress(req)]);
    const selected = b.quick === 5 ? pool.filter((task) => !task.passage && ![8, 22].includes(task.n)) : pool;
    taskList = trainingSet(selected, progress, b.quick === 5 ? 3 : 8, { quick: true });
    Object.assign(doc, { kind: 'training', title: 'Короткая тренировка · ' + b.quick + ' минут' });
  } else if (b.replay) {
    if (!isId(b.replay)) fail(404, 'Тренировка не найдена');
    const original = await Attempt.findOne({ ...owner, _id: b.replay, assignment: null, status: 'finished' });
    if (!original) fail(404, 'Тренировка не найдена');
    const items = original.items.filter((item) => !b.onlyWrong ||
      (item.checked && !item.pending && !item.correct && item.answer));
    const map = await getTasksByIds(items.map((item) => item.task));
    taskList = items.map((item) => map.get(String(item.task))).filter((task) => task?.visibility === 'public' && !task.archived);
    if (!taskList.length) fail(404, 'Нет доступных заданий для повтора');
    Object.assign(doc, { kind: 'training', title: b.onlyWrong ? 'Повтор ошибок · ' + original.title : 'Повтор · ' + original.title });
  } else if (b.similar) {
    if (!isId(b.similar)) fail(404, 'Задание не найдено');
    const source = await findTaskAny(b.similar);
    if (!source || source.visibility !== 'public' || source.archived) fail(404, 'Задание не найдено');
    const exclude = Array.isArray(b.exclude) ? b.exclude.slice(0, 80) : [];
    taskList = await similarTasks(req, source, exclude);
    Object.assign(doc, { kind: 'training', title: 'Похожее задание · № ' + source.n });
  } else if (b.task) {
    if (!isId(b.task)) fail(404, 'Задание не найдено');
    const t = await findTaskAny(b.task);
    if (!t || t.visibility !== 'public' || t.archived) fail(404, 'Задание не найдено');
    const subjMeta = getAnySubject(t.subject || 'russian');
    const tmeta = taskMeta(t.subject || 'russian', t.n) || subjMeta?.tasks?.find((x) => x.n === t.n);
    taskList = [t];
    Object.assign(doc, { kind: 'training', subject: t.subject || 'russian', title: 'Задание ' + t.n + (tmeta?.title ? ' · ' + tmeta.title : '') });
  } else if (b.endless != null && /^\d{1,2}$/.test(String(b.endless).trim())) {
    const n = Math.trunc(Number(b.endless));
    const meta = taskMeta(subject, n);
    if (!meta) fail(400, 'Неизвестный номер задания');
    taskList = await sampleTasksCombined({ subject, n, visibility: 'public' }, 30);
    if (!taskList.length) fail(404, 'Пока нет заданий с таким номером');
    Object.assign(doc, { kind: 'training', endless: n, title: 'Бесконечно · задание ' + n + (meta.title ? ' · ' + meta.title : '') });
  } else if (b.training) {
    const n = Number(b.training.n);
    const meta = taskMeta(subject, n);
    if (!meta && !b.training.bank) fail(400, 'Неизвестный номер задания');
    const f = { subject, ...(meta ? { n } : {}), visibility: 'public' };
    if (b.training.type) f.type = String(b.training.type);
    if (b.training.difficulty) f.difficulty = Number(b.training.difficulty);
    const count = Math.min(30, Math.max(1, Math.trunc(Number(b.training.count) || 10)));
    const status = STUDY_STATUSES.includes(b.training.status) ? b.training.status : '';
    if (b.training.bank) {
      const [pool, progress] = await Promise.all([studyPool({ q: b.training.q, subject, countReady: b.training.gradedOnly === true }), studyProgress(req)]);
      taskList = trainingSet(selectStudy(pool, progress, b.training).filtered, progress, count);
      if ([5, 10, 15, 20, 25, 30].includes(b.training.timeLimit)) doc.settings.timeLimit = b.training.timeLimit;
    } else if (status || b.training.rule || b.training.q) {
      const [pool, progress] = await Promise.all([
        studyPool({ ...f, rule: b.training.rule, q: b.training.q }),
        status ? studyProgress(req, n) : null,
      ]);
      taskList = trainingSet(pool.filter((task) => matchesProgress(task, status, progress)), progress, count);
    } else taskList = await sampleTasksCombined(f, count);
    if (!taskList.length) fail(404, 'Пока нет заданий с такими параметрами — попробуйте другой тип или уровень');
    const tname = meta?.types.find((t) => t[0] === b.training.type)?.[1];
    Object.assign(doc, { kind: 'training', title: meta ? `Тренировка · задание ${n}${tname ? ' · ' + tname : ''}` : 'Подборка из банка' });
  } else if (b.mistakes) {
    if (!req.user) fail(401, 'Работа над ошибками доступна после входа');
    const f = { user: req.user._id, resolved: false };
    if (b.mistakes.n) f.n = Number(b.mistakes.n);
    if (b.mistakes.due) f.$or = [{ nextReviewAt: null }, { nextReviewAt: { $lte: new Date() } }];
    const ms = await Mistake.find(f).sort({ updatedAt: 1 }).limit(Math.min(30, Number(b.mistakes.count) || 15));
    if (!ms.length) fail(404, 'Ошибок для разбора нет — отличная работа');
    const map = await getTasksByIds(ms.map((m) => m.task));
    taskList = ms.map((m) => map.get(String(m.task))).filter(Boolean);
    Object.assign(doc, { kind: 'mistakes', title: b.mistakes.n ? `Работа над ошибками · задание ${b.mistakes.n}` : 'Работа над ошибками' });
  } else fail(400, 'Не указано, что решать');

  if (!taskList.length) fail(404, 'Подходящих заданий пока нет');
  doc.items = taskList.map((t) => {
    const meta = taskMeta(doc.subject, t.n) || {};
    return { task: t._id, n: t.n, max: meta.max ?? 1 };
  });
  const nums = new Set(taskList.map((t) => t.n));
  const taskCount = getSubject(doc.subject)?.taskCount || 27;
  doc.fullExam = doc.kind === 'exam' && nums.size === taskCount && taskList.length === taskCount;
  const a = await Attempt.create(doc);
  recompute(a);
  res.json(await present(req, a, 'owner'));
}));

const guestAttempts = (req) => ({ guestKey: req.guestKey, user: null, assignment: null });

r.get('/guest-progress', requireAuth, wrap(async (req, res) => {
  res.json({ count: await Attempt.countDocuments(guestAttempts(req)) });
}));

r.post('/guest-progress', requireAuth, wrap(async (req, res) => {
  const result = await Attempt.updateMany(guestAttempts(req), {
    $set: { user: req.user._id },
    $unset: { guestKey: '' },
  }, { timestamps: false });
  res.json({ moved: result.modifiedCount });
}));

r.get('/diagnostic/latest', wrap(async (req, res) => {
  const owner = studyOwner(req);
  const [active, complete] = await Promise.all([
    Attempt.findOne({ ...owner, mode: 'diagnostic', status: 'active' }).sort({ startedAt: -1 }).select('_id').lean(),
    Attempt.findOne({ ...owner, mode: 'diagnostic', status: 'finished' }).sort({ finishedAt: -1 }).select('items finishedAt').lean(),
  ]);
  res.json({ active: active?._id, result: complete ? { ...diagnosticSummary(complete.items), at: complete.finishedAt } : null });
}));

r.get('/mine', wrap(async (req, res) => {
  const q = req.user ? { user: req.user._id } : { guestKey: req.guestKey, user: null };
  const items = await Attempt.find(q).sort({ updatedAt: -1 }).limit(Math.min(300, Math.max(1, Math.trunc(Number(req.query.limit) || 50))))
    .select('title kind status primary secondary maxPrimary fullExam variant assignment startedAt finishedAt items.n items.correct items.checked items.pending items.secondsSpent items.answer items.solutionMethod');
  res.json({ items: items.map((attempt) => {
    const row = attempt.toObject();
    row.items = row.items.map(({ n, correct, checked, pending, secondsSpent, answer, solutionMethod }) =>
      ({ n, correct: Boolean(checked && correct), checked, pending, secondsSpent, answered: Boolean(answer), solutionMethod }));
    return row;
  }) });
}));

async function load(req, needOwner = true) {
  if (!isId(req.params.id)) fail(404, 'Попытка не найдена');
  const a = await Attempt.findById(req.params.id);
  if (!a) fail(404, 'Попытка не найдена');
  const role = await canView(req, a);
  if (!role) fail(403, 'Нет доступа к этой попытке');
  if (needOwner && role !== 'owner') fail(403, 'Изменять попытку может только ученик');
  return { a, role };
}
const idx = (a, i) => { const it = a.items[Number(i)]; if (!it) fail(404, 'Задание не найдено'); return it; };

r.get('/:id', wrap(async (req, res) => {
  const { a, role } = await load(req, false);
  res.json(await present(req, a, role));
}));

// Автосохранение ответа и пометок
function recordSeconds(item, value) {
  if (Number.isFinite(value) && value >= 0) {
    item.secondsSpent = Math.max(item.secondsSpent || 0, Math.min(86400, Math.floor(value)));
  }
}

r.put('/:id/items/:i', wrap(async (req, res) => {
  const { a } = await load(req);
  if (a.status === 'finished') fail(400, 'Попытка уже завершена');
  const it = idx(a, req.params.i);
  if (it.checked && a.kind !== 'exam') return res.json({ ok: true, locked: true });
  recordSeconds(it, req.body.secondsSpent);
  if (req.body.answer != null) it.answer = clampStr(req.body.answer, 20000);
  if (req.body.state != null) {
    const s = JSON.stringify(req.body.state);
    if (s.length > 60000) fail(413, 'Слишком много пометок');
    it.state = req.body.state;
  }
  if (req.body.solutionMethod != null) it.solutionMethod = clampStr(req.body.solutionMethod, 40);
  a.markModified('items');
  await a.save();
  res.json({ ok: true });
}));

// Проверка одного задания (тренировки и работа над ошибками)
r.post('/:id/items/:i/check', wrap(async (req, res) => {
  const { a } = await load(req);
  if (a.kind === 'exam') fail(400, 'В пробном варианте ответы проверяются после завершения');
  const it = idx(a, req.params.i);
  const task = await findTaskAny(it.task);
  await attachStats(task ? [task] : []);
  if (!task) fail(404, 'Задание удалено');
  if (!it.checked) {
    recordSeconds(it, req.body.secondsSpent);
    if (a.status === 'finished') fail(400, 'Попытка уже завершена');
    if (req.body.answer != null) it.answer = clampStr(req.body.answer, 20000);
    if (req.body.state != null) {
      if (JSON.stringify(req.body.state).length > 60000) fail(413, 'Слишком много пометок');
      it.state = req.body.state;
    }
    if (req.body.solutionMethod != null) it.solutionMethod = clampStr(req.body.solutionMethod, 40);
    scoreItem(it, task);
    it.checked = true;
    it.checkedAt = new Date();
    if (task.answerType !== 'essay' && !it.pending && it.answer) await recordResult(a.user, task, it.correct, it.answer);
  }
  recompute(a);
  if (a.items.every((x) => x.checked)) { a.status = 'finished'; a.finishedAt = new Date(); }
  a.markModified('items');
  await a.save();
  await qualifyInvite(a);
  const streak = await touchStreak(a.user);
  res.json({ item: { ...it.toObject(), task: publicTask(task, { reveal: true }) }, primary: a.primary, maxPrimary: a.maxPrimary, status: a.status, streak });
}));

// Самооценка/оценка сочинения по критериям
r.put('/:id/items/:i/essay', wrap(async (req, res) => {
  const { a, role } = await load(req, false);
  const it = idx(a, req.params.i);
  const crit = getSubject(a.subject)?.essayCriteria || [];
  if (role === 'owner' && a.assignment) fail(403, 'Сочинение в работе учителя оценивает учитель');
  const scores = {};
  for (const [k, , max] of crit) scores[k] = Math.max(0, Math.min(max, Number(req.body.scores?.[k]) || 0));
  const task = await findTaskAny(it.task);
  if (!task) fail(404, 'Задание удалено');
  if ((task.answerType || taskMeta(task.subject, task.n)?.answer) !== 'essay') fail(400, 'Это задание не является сочинением');
  it.essay = scores;
  scoreItem(it, task);
  it.checked = true;
  const finishedNow = a.status === 'active' && a.items.every((x) => x.checked);
  if (finishedNow) { a.status = 'finished'; a.finishedAt = new Date(); }
  recompute(a);
  a.markModified('items');
  await a.save();
  if (finishedNow) await touchStreak(a.user);
  await qualifyInvite(a);
  res.json({ item: it, primary: a.primary, secondary: a.secondary, status: a.status, finishedAt: a.finishedAt });
}));

// Подсказка (учитель видит, что ученик её открыл)
r.post('/:id/items/:i/hint', wrap(async (req, res) => {
  const { a } = await load(req);
  if (a.settings?.allowHints === false) fail(403, 'Учитель отключил подсказки в этой работе');
  const it = idx(a, req.params.i);
  const task = await findTaskAny(it.task);
  const h = Number(req.body.index) || 0;
  if (!task?.hints?.[h]) fail(404, 'Подсказки нет');
  if (!it.hints.includes(h)) {
    it.hints.push(h);
    a.events.push({ type: 'hint', task: task._id, n: task.n, data: { index: h } });
    a.markModified('items');
    await a.save();
  }
  res.json({ hint: task.hints[h], index: h, opened: it.hints });
}));

// Открытие правила/теории во время решения
r.post('/:id/items/:i/rule', wrap(async (req, res) => {
  const { a } = await load(req);
  if (a.settings?.allowRules === false && a.status === 'active') fail(403, 'Учитель отключил просмотр правил в этой работе');
  const it = idx(a, req.params.i);
  const key = clampStr(req.body.rule, 80);
  if (a.status === 'active') {
    if (!it.rules.includes(key)) it.rules.push(key);
    a.events.push({ type: 'rule', task: it.task, n: it.n, data: { rule: key, word: clampStr(req.body.word, 80) } });
    a.markModified('items');
    await a.save();
  }
  res.json({ ok: true, rules: it.rules });
}));

r.post('/:id/finish', wrap(async (req, res) => {
  const { a } = await load(req);
  if (a.status !== 'finished') {
    const map = await getTasksByIds(a.items.map((x) => x.task));
    const byId = Object.fromEntries([...map.entries()]);
    for (const it of a.items) {
      const t = byId[String(it.task)];
      if (!t || it.checked) continue;
      scoreItem(it, t);
      if (t.answerType !== 'essay') {
        it.checked = true;
        it.checkedAt = new Date();
        if (it.answer && !it.pending) await recordResult(a.user, t, it.correct, it.answer);
      }
    }
    a.status = 'finished';
    a.finishedAt = new Date();
    recompute(a);
    a.markModified('items');
    await a.save();
    await touchStreak(a.user);
  }
  await qualifyInvite(a);
  res.json(await present(req, a, 'owner'));
}));

r.delete('/:id', requireAuth, wrap(async (req, res) => {
  const { a } = await load(req);
  if (a.assignment) fail(400, 'Работу учителя удалить нельзя');
  await a.deleteOne();
  res.json({ ok: true });
}));

export default r;
