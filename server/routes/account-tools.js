import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { ActivityLog, Attempt, DrillStat, Klass, LearningPrefs, Mistake, PracticeStat, QuizReview, Report, SavedTask, Task, Theory, Ticket, User, Variant } from '../models/index.js';
import { clearAuthCookie, requireAuth } from '../lib/auth.js';
import { clampStr, fail, wrap } from '../lib/util.js';

const r = Router();
r.use(requireAuth);

r.get('/invites', wrap(async (req, res) => {
  const identity = req.user._id;
  await User.updateOne({ _id: identity, inviteCode: null }, { $set: { inviteCode: randomBytes(9).toString('base64url') } });
  const [self, invites] = await Promise.all([
    User.findById(identity).select('inviteCode inviteQualifiedAt').lean(),
    User.find({ invitedBy: identity }).sort({ createdAt: -1 }).limit(100).select('name createdAt inviteQualifiedAt').lean(),
  ]);
  res.json({ code: self.inviteCode, invites: invites.map(({ name, createdAt, inviteQualifiedAt }) =>
    ({ name, createdAt, qualified: Boolean(inviteQualifiedAt) })),
  unlocked: Boolean(self.inviteQualifiedAt || invites.some((row) => row.inviteQualifiedAt)) ||
    Boolean(await User.exists({ invitedBy: identity, inviteQualifiedAt: { $ne: null } })) });
}));

const prefsValues = {
  onboarding: { grade: String, target: Number, date: String, weekly: Number, weak: Number },
  guide: { done: Boolean, completed: Boolean, step: Number, at: Date },
  plan: { time: Number, goal: Number, term: Number },
};
const clampNumber = (value, max = 1000000) => Math.max(0, Math.min(max, Math.trunc(Number(value))));
const boundedPrefs = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'Некорректные настройки');
  const clean = {};
  const clear = [];
  for (const key of Object.keys(prefsValues)) {
    if (value[key] === null) { clear.push(key); continue; }
    const source = value[key];
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue;
    const section = {};
    for (const [field, kind] of Object.entries(prefsValues[key])) {
      const raw = source[field];
      if (kind === String && (typeof raw === 'string' || typeof raw === 'number')) section[field] = clampStr(String(raw), 80);
      else if (kind === Number && Number.isFinite(Number(raw)) && raw !== '') section[field] = clampNumber(raw);
      else if (kind === Boolean && typeof raw === 'boolean') section[field] = raw;
      else if (kind === Date && !Number.isNaN(Date.parse(raw))) section[field] = new Date(raw);
    }
    if (Object.keys(section).length) clean[key] = section;
  }
  return { clean, clear };
};
r.get('/preferences', wrap(async (req, res) => {
  const prefs = await LearningPrefs.findOne({ user: req.user._id }).lean();
  res.set('Cache-Control', 'no-store').json({ onboarding: prefs?.onboarding || null, guide: prefs?.guide || null, plan: prefs?.plan || null });
}));
r.put('/preferences', wrap(async (req, res) => {
  const { clean, clear } = boundedPrefs(req.body?.preferences || req.body);
  if (!Object.keys(clean).length && !clear.length) fail(400, 'Нет допустимых настроек');
  const update = {};
  if (Object.keys(clean).length) update.$set = clean;
  if (clear.length) update.$unset = Object.fromEntries(clear.map((key) => [key, '']));
  await LearningPrefs.findOneAndUpdate({ user: req.user._id }, update, { upsert: true, runValidators: true });
  res.json({ ok: true });
}));

r.get('/export', wrap(async (req, res) => {
  const uid = req.user._id;
  const [profile, attempts, mistakes, bookmarks, reports, learningPrefs] = await Promise.all([
    User.findById(uid).select('name email role createdAt streak').lean(),
    Attempt.find({ user: uid }).select('-guestKey -events').sort({ startedAt: -1 }).lean(),
    Mistake.find({ user: uid }).lean(),
    SavedTask.find({ owner: 'u:' + uid }).select('task createdAt -_id').lean(),
    Report.find({ user: uid }).select('kind task theory reason status reply createdAt updatedAt').lean(),
    LearningPrefs.findOne({ user: uid }).lean(),
  ]);
  await ActivityLog.create({ actor: uid, action: 'account.export', details: { attempts: attempts.length, mistakes: mistakes.length } });
  res.set('Cache-Control', 'no-store').json({ version: 1, exportedAt: new Date(), profile, attempts, mistakes, bookmarks, reports, learningPrefs });
}));

const deletionLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 6, standardHeaders: true,
  legacyHeaders: false, message: { error: 'Слишком много попыток. Повторите позже.' } });
r.delete('/me', deletionLimiter, wrap(async (req, res) => {
  const account = await User.findById(req.user._id).select('email passwordHash role');
  if (!account || !await bcrypt.compare(String(req.body?.password || ''), account.passwordHash)) fail(400, 'Неверный пароль');
  const user = account._id;
  const owned = await Promise.all([Klass.exists({ teacher: user }), Task.exists({ author: user }),
    Theory.exists({ author: user }), Variant.exists({ author: user })]);
  if (account.role !== 'student' || owned.some(Boolean)) fail(409, 'Для удаления аккаунта с авторскими материалами обратитесь в поддержку');
  await Promise.all([
    Attempt.deleteMany({ user }), Mistake.deleteMany({ user }), DrillStat.deleteMany({ user }), PracticeStat.deleteMany({ user }),
    QuizReview.deleteMany({ owner: 'u:' + user }), SavedTask.deleteMany({ owner: 'u:' + user }),
    Report.deleteMany({ user }), Ticket.deleteMany({ user }),
    Klass.updateMany({ students: user }, { $pull: { students: user } }),
    User.updateMany({ invitedBy: user }, { $unset: { invitedBy: '' } }),
    ActivityLog.updateMany({ actor: user }, { $unset: { actor: '' } }),
    LearningPrefs.deleteOne({ user }),
  ]);
  await User.deleteOne({ _id: user });
  clearAuthCookie(res);
  res.json({ ok: true });
}));

export default r;
