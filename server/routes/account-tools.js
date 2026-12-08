import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { ActivityLog, Attempt, DrillStat, Klass, Mistake, PracticeStat, QuizReview, Report, SavedTask, Task, Theory, Ticket, User, Variant } from '../models/index.js';
import { clearAuthCookie, requireAuth } from '../lib/auth.js';
import { fail, wrap } from '../lib/util.js';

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

r.get('/export', wrap(async (req, res) => {
  const uid = req.user._id;
  const [profile, attempts, mistakes, bookmarks, reports] = await Promise.all([
    User.findById(uid).select('name email role createdAt streak').lean(),
    Attempt.find({ user: uid }).select('-guestKey -events').sort({ startedAt: -1 }).lean(),
    Mistake.find({ user: uid }).lean(),
    SavedTask.find({ owner: 'u:' + uid }).select('task createdAt -_id').lean(),
    Report.find({ user: uid }).select('kind task theory reason status reply createdAt updatedAt').lean(),
  ]);
  await ActivityLog.create({ actor: uid, action: 'account.export', details: { attempts: attempts.length, mistakes: mistakes.length } });
  res.set('Cache-Control', 'no-store').json({ version: 1, exportedAt: new Date(), profile, attempts, mistakes, bookmarks, reports });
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
  ]);
  await User.deleteOne({ _id: user });
  clearAuthCookie(res);
  res.json({ ok: true });
}));

export default r;
