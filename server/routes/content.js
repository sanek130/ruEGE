import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { reportReasons, reportStatuses } from '../../shared/reports.js';
import { News, Project, Setting, Ticket, Report, Task, User, Attempt, ActivityLog, isId } from '../models/index.js';
import { catalogTasks, findTaskAny, getTasksByIds } from '../lib/catalog.js';
import { requireAuth, requireAdmin, isAdmin, isTeacher } from '../lib/auth.js';
import { userBrief } from '../lib/present.js';
import { wrap, fail, clampStr } from '../lib/util.js';
import { subjects, plannedSubjects, upcoming } from '../../shared/subjects/index.js';
import { rules as rulesRu } from '../../shared/subjects/russian-rules.js';
import { rules as rulesMath } from '../../shared/subjects/math-profil-rules.js';
import { rules as rulesInf } from '../../shared/subjects/informatics-rules.js';

const r = Router();

// ===== мета =====
export const publicMeta = wrap(async (req, res) => {
  const s = await Setting.findOne({ key: 'site' }).lean();
  res.set('Cache-Control', 'public, max-age=60').json({ subjects: Object.values(subjects), planned: Object.values(plannedSubjects), upcoming, rules: { russian: rulesRu, 'math-profil': rulesMath, informatics: rulesInf }, site: s?.value || {} });
});

// ===== настройки сайта (донаты, контакты) =====
r.put('/settings', requireAdmin, wrap(async (req, res) => {
  const v = req.body || {};
  const value = {
    donate: (Array.isArray(v.donate) ? v.donate : []).slice(0, 8).map((d) => ({ title: clampStr(d.title, 80), url: clampStr(d.url, 500), note: clampStr(d.note, 200) })),
    telegram: clampStr(v.telegram, 200), email: clampStr(v.email, 200), about: clampStr(v.about, 3000),
  };
  await Setting.updateOne({ key: 'site' }, { $set: { value } }, { upsert: true });
  res.json({ site: value });
}));

// ===== новости =====
r.get('/news', wrap(async (req, res) => {
  const items = await News.find().sort({ pinned: -1, createdAt: -1 }).limit(Number(req.query.limit) || 30).populate('author', 'name');
  res.json({ items: items.map((n) => ({ _id: n._id, title: n.title, body: n.body, tag: n.tag, pinned: n.pinned, createdAt: n.createdAt, author: userBrief(n.author) })) });
}));
r.get('/news/:id', wrap(async (req, res) => {
  const n = await News.findById(req.params.id).populate('author', 'name');
  if (!n) fail(404, 'Новость не найдена');
  res.json({ item: n });
}));
r.post('/news', requireAdmin, wrap(async (req, res) => {
  const n = await News.create({ title: clampStr(req.body.title, 200), body: clampStr(req.body.body, 30000), tag: clampStr(req.body.tag, 40) || 'Новости', pinned: !!req.body.pinned, author: req.user._id });
  res.json({ item: n });
}));
r.put('/news/:id', requireAdmin, wrap(async (req, res) => {
  const n = await News.findById(req.params.id);
  if (!n) fail(404, 'Новость не найдена');
  Object.assign(n, { title: clampStr(req.body.title, 200), body: clampStr(req.body.body, 30000), tag: clampStr(req.body.tag, 40), pinned: !!req.body.pinned });
  await n.save();
  res.json({ item: n });
}));
r.delete('/news/:id', requireAdmin, wrap(async (req, res) => { await News.deleteOne({ _id: req.params.id }); res.json({ ok: true }); }));

// ===== другие проекты =====
r.get('/projects', wrap(async (req, res) => res.json({ items: await Project.find().sort({ order: 1, createdAt: 1 }) })));
r.post('/projects', requireAdmin, wrap(async (req, res) => {
  const p = await Project.create({ title: clampStr(req.body.title, 120), description: clampStr(req.body.description, 1000), url: clampStr(req.body.url, 500), tag: clampStr(req.body.tag, 40), order: Number(req.body.order) || 0 });
  res.json({ item: p });
}));
r.put('/projects/:id', requireAdmin, wrap(async (req, res) => {
  const p = await Project.findByIdAndUpdate(req.params.id, { title: clampStr(req.body.title, 120), description: clampStr(req.body.description, 1000), url: clampStr(req.body.url, 500), tag: clampStr(req.body.tag, 40), order: Number(req.body.order) || 0 }, { new: true });
  res.json({ item: p });
}));
r.delete('/projects/:id', requireAdmin, wrap(async (req, res) => { await Project.deleteOne({ _id: req.params.id }); res.json({ ok: true }); }));

// ===== поддержка =====
r.post('/support', wrap(async (req, res) => {
  const message = clampStr(req.body.message, 5000).trim();
  if (message.length < 5) fail(400, 'Опишите вопрос подробнее');
  const email = req.user?.email || clampStr(req.body.email, 200);
  const t = await Ticket.create({ user: req.user?._id, email, topic: clampStr(req.body.topic, 100), message });
  res.json({ ticket: t });
}));
r.get('/support/mine', requireAuth, wrap(async (req, res) => res.json({ items: await Ticket.find({ user: req.user._id }).sort({ createdAt: -1 }) })));
r.get('/support', requireAdmin, wrap(async (req, res) => res.json({ items: await Ticket.find().sort({ status: 1, createdAt: -1 }).limit(200).populate('user', 'name') })));
r.patch('/support/:id', requireAdmin, wrap(async (req, res) => {
  const t = await Ticket.findById(req.params.id);
  if (!t) fail(404, 'Обращение не найдено');
  if (req.body.reply != null) { t.reply = clampStr(req.body.reply, 5000); t.status = 'answered'; }
  if (req.body.status) t.status = req.body.status;
  await t.save();
  res.json({ ticket: t });
}));

// ===== сообщения об ошибках в заданиях =====
const reportLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: true,
  legacyHeaders: false, message: { error: 'Слишком много жалоб. Повторите позже.' } });
r.post('/reports', reportLimit, wrap(async (req, res) => {
  const message = clampStr(req.body.message, 3000).trim();
  if (message.length < 3) fail(400, 'Опишите ошибку');
  const reason = req.body.reason ?? 'other';
  if (!Object.hasOwn(reportReasons, reason)) fail(400, 'Неизвестная причина');
  let recipient;
  if (req.body.task) {
    if (!isId(req.body.task)) fail(404, 'Задание не найдено');
    const t = await findTaskAny(req.body.task);
    if (!t) fail(404, 'Задание не найдено');
    recipient = t?.author?._id || t?.author || undefined;
  }
  const rep = await Report.create({ kind: req.body.task ? 'task' : (req.body.theory ? 'theory' : 'other'), task: req.body.task || undefined, theory: req.body.theory, user: req.user?._id, recipient, message, reason });
  res.json({ report: { _id: rep._id, status: rep.status } });
}));
r.get('/reports/mine', requireAuth, wrap(async (req, res) => {
  const items = await Report.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(100)
    .select('task theory reason message status reply createdAt updatedAt').lean();
  res.json({ items });
}));
r.get('/reports', requireAuth, wrap(async (req, res) => {
  if (!isTeacher(req.user)) return res.json({ items: [] });
  const q = isAdmin(req.user) && req.query.all ? {} : { recipient: req.user._id };
  const items = await Report.find(q).sort({ status: 1, createdAt: -1 }).limit(200).populate('user', 'name').lean();
  const tmap = await getTasksByIds(items.map((x) => x.task).filter(Boolean));
  for (const x of items) if (x.task) { const t = tmap.get(String(x.task)); x.task = t ? { _id: t._id, n: t.n, instruction: t.instruction } : null; }
  res.json({ items });
}));
r.patch('/reports/:id', requireAuth, wrap(async (req, res) => {
  const rep = await Report.findById(req.params.id);
  if (!rep) fail(404, 'Сообщение не найдено');
  if (!isAdmin(req.user) && String(rep.recipient) !== String(req.user._id)) fail(403, 'Нет доступа');
  if (req.body.status) {
    if (!Object.hasOwn(reportStatuses, req.body.status)) fail(400, 'Неизвестный статус');
    if (rep.status !== req.body.status) {
      rep.status = req.body.status;
      rep.updates.push({ by: req.user._id, status: rep.status, at: new Date() });
    }
  }
  if (req.body.reply != null) rep.reply = clampStr(req.body.reply, 3000);
  await rep.save();
  await ActivityLog.create({ actor: req.user._id, action: 'report.update', details: { id: rep._id, status: rep.status } });
  res.json({ report: rep });

}));

// ===== администрирование =====
r.get('/admin/users', requireAdmin, wrap(async (req, res) => {
  const rx = String(req.query.q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const q = rx ? { $or: [{ email: { $regex: rx, $options: 'i' } }, { name: { $regex: rx, $options: 'i' } }] } : {};
  res.json({ items: await User.find(q).sort({ createdAt: -1 }).limit(200).select('email name role createdAt lastSeen streak') });
}));
r.patch('/admin/users/:id', requireAdmin, wrap(async (req, res) => {
  if (!['student', 'teacher', 'admin'].includes(req.body.role)) fail(400, 'Неизвестная роль');
  if (String(req.params.id) === String(req.user._id) && req.body.role !== 'admin') fail(400, 'Нельзя снять собственную роль администратора');
  const u = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select('email name role');
  if (!u) fail(404, 'Пользователь не найден');
  await ActivityLog.create({ actor: req.user._id, action: 'user.role', details: { id: u._id, role: u.role } });
  res.json({ user: u });
}));
r.delete('/admin/users/:id', requireAdmin, wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) fail(400, 'Нельзя удалить самого себя');
  const target = await User.findById(req.params.id);
  if (!target) fail(404, 'Пользователь не найден');
  if (target.role === 'admin') {
    const admins = await User.countDocuments({ role: 'admin' });
    if (admins <= 1) fail(400, 'Нельзя удалить последнего администратора');
  }
  await Attempt.deleteMany({ user: target._id });
  await User.deleteOne({ _id: target._id });
  res.json({ ok: true });
}));
r.get('/admin/overview', requireAdmin, wrap(async (req, res) => {
  const [users, teachers, tickets, reports] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: { $in: ['teacher', 'admin'] } }),
    Ticket.countDocuments({ status: 'open' }), Report.countDocuments({ status: 'open' }),
  ]);
  res.json({ users, teachers, tasks: catalogTasks.length + await Task.countDocuments(), tickets, reports });
}));

export default r;
