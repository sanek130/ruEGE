import { Router } from 'express';
import { Klass, Assignment, Attempt, User, Variant, isId } from '../models/index.js';
import { requireAuth, requireTeacher, isAdmin } from '../lib/auth.js';
import { buildResults } from '../lib/results.js';
import { wrap, fail, clampStr, makeCode } from '../lib/util.js';
import { findVariantAny, getVariantsByIds, variantTaskRefs } from '../lib/catalog.js';

const r = Router();
r.use(requireAuth);

const isClassTeacher = (u, k) => isAdmin(u) || String(k.teacher?._id || k.teacher) === String(u._id);
const isMember = (u, k) => k.students.some((s) => String(s._id || s) === String(u._id));

r.get('/', wrap(async (req, res) => {
  const [teaching, joined] = await Promise.all([
    Klass.find({ teacher: req.user._id }).sort({ createdAt: -1 }),
    Klass.find({ students: req.user._id }).populate('teacher', 'name'),
  ]);
  res.json({
    teaching: teaching.map((k) => ({ _id: k._id, name: k.name, code: k.code, students: k.students.length, createdAt: k.createdAt })),
    joined: joined.map((k) => ({ _id: k._id, name: k.name, teacher: k.teacher?.name || 'Учитель', students: k.students.length })),
  });
}));

r.post('/', requireTeacher, wrap(async (req, res) => {
  const name = clampStr(req.body.name, 120).trim();
  if (!name) fail(400, 'Введите название класса');
  const k = await Klass.create({ name, teacher: req.user._id, code: makeCode(6) });
  res.json({ class: k });
}));

r.post('/join', wrap(async (req, res) => {
  const code = clampStr(req.body.code, 20).trim().toUpperCase();
  const k = await Klass.findOne({ code });
  if (!k) fail(404, 'Класс с таким кодом не найден');
  if (String(k.teacher) === String(req.user._id)) fail(400, 'Это ваш собственный класс');
  if (!isMember(req.user, k)) { k.students.push(req.user._id); await k.save(); }
  res.json({ class: { _id: k._id, name: k.name } });
}));

// Подставляет variant (каталог или БД) в объекты assignment
async function attachVariants(list) {
  const map = await getVariantsByIds(list.map((a) => a.variant).filter(Boolean));
  for (const a of list) if (a.variant) a.variant = map.get(String(a.variant)) || null;
  return list;
}

// Мои работы (ученик — все работы из моих классов, учитель — выданные мной)
r.get('/assignments/mine', wrap(async (req, res) => {
  const myClasses = await Klass.find({ students: req.user._id }).select('_id name');
  const ids = myClasses.map((k) => k._id);
  const list = await Assignment.find({ class: { $in: ids } }).sort({ createdAt: -1 }).populate('class', 'name').populate('teacher', 'name').lean();
  await attachVariants(list);
  const atts = await Attempt.find({ user: req.user._id, assignment: { $in: list.map((a) => a._id) } }).select('assignment status primary maxPrimary secondary fullExam');
  const st = {};
  for (const a of atts) {
    const k = String(a.assignment);
    if (!st[k] || (a.status === 'finished' && (st[k].status !== 'finished' || a.primary > st[k].primary))) st[k] = a;
  }
  const teaching = isAdmin(req.user) || req.user.role === 'teacher'
    ? await Assignment.find({ teacher: req.user._id }).sort({ createdAt: -1 }).limit(50).populate('class', 'name').lean()
    : [];
  await attachVariants(teaching);
  const fmt = (as) => ({ _id: as._id, title: as.title || as.variant?.title, kind: as.variant?.kind, tasks: as.variant?.tasks?.length || 0, class: as.class?.name, classId: as.class?._id, teacher: as.teacher?.name, deadline: as.deadline, settings: as.settings, createdAt: as.createdAt });
  res.json({
    assigned: list.map((as) => ({ ...fmt(as), my: st[String(as._id)] ? { status: st[String(as._id)].status, primary: st[String(as._id)].primary, maxPrimary: st[String(as._id)].maxPrimary, secondary: st[String(as._id)].secondary, fullExam: st[String(as._id)].fullExam } : null })),
    teaching: teaching.map(fmt),
  });
}));

r.get('/assignments/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Работа не найдена');
  const as = await Assignment.findById(req.params.id).populate('class').populate('teacher', 'name').lean();
  if (!as) fail(404, 'Работа не найдена');
  await attachVariants([as]);
  const teacher = isClassTeacher(req.user, as.class);
  if (!teacher && !isMember(req.user, as.class)) fail(403, 'Вы не состоите в этом классе');
  const mine = await Attempt.find({ user: req.user._id, assignment: as._id }).sort({ createdAt: -1 }).select('status primary maxPrimary secondary fullExam startedAt finishedAt');
  res.json({ assignment: { _id: as._id, title: as.title || as.variant?.title, variant: as.variant, class: { _id: as.class._id, name: as.class.name }, teacher: as.teacher?.name, deadline: as.deadline, settings: as.settings }, attempts: mine, isTeacher: teacher });
}));

r.get('/assignments/:id/results', wrap(async (req, res) => {
  const as = await Assignment.findById(req.params.id).populate({ path: 'class', populate: { path: 'students', select: 'name email' } }).lean();
  if (!as) fail(404, 'Работа не найдена');
  const v = as.variant ? await findVariantAny(as.variant) : null;
  if (!v) fail(404, 'Вариант не найден');
  const teacher = isClassTeacher(req.user, as.class);
  if (!teacher) {
    if (!isMember(req.user, as.class)) fail(403, 'Нет доступа');
    if (as.settings.showTable === 'none') fail(403, 'Учитель скрыл таблицу результатов');
  }
  const mode = teacher || as.settings.showTable === 'full' ? 'full' : 'scores';
  let vTasks;
  if (v.seedKey) vTasks = await variantTaskRefs(v);
  else vTasks = (await Variant.findById(v._id).populate('tasks', 'n').lean())?.tasks || [];
  const data = await buildResults({ filter: { assignment: as._id }, variant: { ...v, tasks: vTasks }, students: as.class.students, viewer: req.user, anonymize: !teacher && as.settings.anonymize, mode });
  if (!teacher) data.rows.forEach((row) => { if (!row.self) delete row.attempt; });
  res.json({ title: as.title || v.title, className: as.class.name, deadline: as.deadline, canManage: teacher, mode, ...data });
}));

r.delete('/assignments/:id', requireTeacher, wrap(async (req, res) => {
  const as = await Assignment.findById(req.params.id);
  if (!as) fail(404, 'Работа не найдена');
  if (!isAdmin(req.user) && String(as.teacher) !== String(req.user._id)) fail(403, 'Нет доступа');
  await as.deleteOne();
  res.json({ ok: true });
}));

r.get('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Класс не найден');
  const k = await Klass.findById(req.params.id).populate('teacher', 'name').populate('students', 'name email streak lastSeen');
  if (!k) fail(404, 'Класс не найден');
  const teacher = isClassTeacher(req.user, k);
  if (!teacher && !isMember(req.user, k)) fail(403, 'Вы не состоите в этом классе');
  const assignments = await Assignment.find({ class: k._id }).sort({ createdAt: -1 }).lean();
  await attachVariants(assignments);
  let students = [];
  if (teacher) {
    const ids = k.students.map((s) => s._id);
    const agg = await Attempt.aggregate([
      { $match: { user: { $in: ids } } },
      { $group: { _id: '$user', attempts: { $sum: 1 }, finished: { $sum: { $cond: [{ $eq: ['$status', 'finished'] }, 1, 0] } }, primary: { $sum: '$primary' }, max: { $sum: '$maxPrimary' }, last: { $max: '$updatedAt' } } },
    ]);
    const byU = Object.fromEntries(agg.map((x) => [String(x._id), x]));
    students = k.students.map((s) => {
      const a = byU[String(s._id)] || {};
      return { _id: s._id, name: s.name || s.email.split('@')[0], email: s.email, streak: s.streak?.current || 0, attempts: a.attempts || 0, finished: a.finished || 0, percent: a.max ? Math.round((a.primary / a.max) * 100) : null, last: a.last || s.lastSeen };
    });
  }
  res.json({
    class: { _id: k._id, name: k.name, code: teacher ? k.code : undefined, teacher: k.teacher?.name, studentsCount: k.students.length },
    isTeacher: teacher, students,
    assignments: assignments.map((a) => ({ _id: a._id, title: a.title || a.variant?.title, kind: a.variant?.kind, tasks: a.variant?.tasks?.length || 0, deadline: a.deadline, settings: a.settings, createdAt: a.createdAt })),
  });
}));

r.patch('/:id', requireTeacher, wrap(async (req, res) => {
  const k = await Klass.findById(req.params.id);
  if (!k || !isClassTeacher(req.user, k)) fail(404, 'Класс не найден');
  if (req.body.name) k.name = clampStr(req.body.name, 120);
  if (req.body.newCode) k.code = makeCode(6);
  await k.save();
  res.json({ class: k });
}));

r.delete('/:id', requireTeacher, wrap(async (req, res) => {
  const k = await Klass.findById(req.params.id);
  if (!k || !isClassTeacher(req.user, k)) fail(404, 'Класс не найден');
  await Assignment.deleteMany({ class: k._id });
  await k.deleteOne();
  res.json({ ok: true });
}));

r.post('/:id/leave', wrap(async (req, res) => {
  await Klass.updateOne({ _id: req.params.id }, { $pull: { students: req.user._id } });
  res.json({ ok: true });
}));

r.delete('/:id/students/:uid', requireTeacher, wrap(async (req, res) => {
  const k = await Klass.findById(req.params.id);
  if (!k || !isClassTeacher(req.user, k)) fail(404, 'Класс не найден');
  k.students = k.students.filter((s) => String(s) !== req.params.uid);
  await k.save();
  res.json({ ok: true });
}));

r.post('/:id/assignments', requireTeacher, wrap(async (req, res) => {
  const k = await Klass.findById(req.params.id);
  if (!k || !isClassTeacher(req.user, k)) fail(404, 'Класс не найден');
  const v = await findVariantAny(req.body.variant);
  if (!v) fail(404, 'Вариант не найден');
  const vAuthor = v.author?._id || v.author;
  if (v.visibility === 'private' && String(vAuthor) !== String(req.user._id) && !isAdmin(req.user)) fail(403, 'Нельзя выдать чужой приватный вариант');
  const s = req.body.settings || {};
  const as = await Assignment.create({
    class: k._id, variant: v._id, teacher: req.user._id, title: clampStr(req.body.title, 200) || v.title,
    deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
    settings: {
      allowHints: s.allowHints !== false, allowRules: s.allowRules !== false,
      showTable: ['none', 'scores', 'full'].includes(s.showTable) ? s.showTable : 'scores',
      anonymize: !!s.anonymize,
      showAnswers: ['after_finish', 'after_deadline', 'never'].includes(s.showAnswers) ? s.showAnswers : 'after_finish',
    },
  });
  res.json({ assignment: as });
}));

export default r;
