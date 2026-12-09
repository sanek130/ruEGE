import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { User } from '../models/index.js';
import { setAuthCookie, clearAuthCookie, requireAuth } from '../lib/auth.js';
import { wrap, fail, clampStr } from '../lib/util.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Слишком много попыток, подождите немного' } });

export const meJson = (u) => u && ({ _id: u._id, email: u.email, name: u.name, role: u.role, streak: u.streak, targetScore: u.targetScore ?? null, createdAt: u.createdAt });

r.post('/register', limiter, wrap(async (req, res) => {
  const email = clampStr(req.body.email, 200).trim().toLowerCase();
  const password = String(req.body.password || '');
  const name = clampStr(req.body.name, 120).trim();
  const role = req.body.role === 'teacher' ? 'teacher' : 'student';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Введите корректный email');
  if (password.length < 6 || Buffer.byteLength(password) > 72) fail(400, 'Пароль должен содержать не менее 6 символов и не более 72 байт');
  if (await User.exists({ email })) fail(409, 'Пользователь с таким email уже есть');
  const code = typeof req.body.inviteCode === 'string' && /^[\w-]{12}$/.test(req.body.inviteCode) ? req.body.inviteCode : null;
  const inviter = code ? await User.findOne({ inviteCode: code }).select('_id').lean() : null;
  const user = await User.create({ email, name, role, invitedBy: inviter?._id, passwordHash: await bcrypt.hash(password, 10) });
  setAuthCookie(res, user);
  res.json({ user: meJson(user) });
}));

r.post('/login', limiter, wrap(async (req, res) => {
  const email = clampStr(req.body.email, 200).trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.passwordHash))) fail(401, 'Неверный email или пароль');
  setAuthCookie(res, user);
  res.json({ user: meJson(user) });
}));

r.post('/logout', (req, res) => { clearAuthCookie(res); res.json({ ok: true }); });

r.get('/me', (req, res) => res.json({ user: meJson(req.user) || null }));

r.patch('/me', requireAuth, limiter, wrap(async (req, res) => {
  const u = await User.findById(req.user._id);
  if (req.body.name != null) u.name = clampStr(req.body.name, 120).trim();
  if (req.body.targetScore != null) {
    const v = Number(req.body.targetScore);
    u.targetScore = Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : null;
  }
  const changePassword = Boolean(req.body.newPassword);
  if (changePassword) {
    if (!(await bcrypt.compare(String(req.body.password || ''), u.passwordHash))) fail(400, 'Текущий пароль неверный');
    if (String(req.body.newPassword).length < 6 || Buffer.byteLength(String(req.body.newPassword)) > 72) fail(400, 'Новый пароль должен содержать не менее 6 символов и не более 72 байт');
    u.passwordHash = await bcrypt.hash(String(req.body.newPassword), 10);
    u.sessionVersion = (u.sessionVersion || 0) + 1;
  }
  if (req.body.role && ['student', 'teacher'].includes(req.body.role) && u.role !== 'admin') u.role = req.body.role;
  await u.save();
  if (changePassword) setAuthCookie(res, u);
  res.json({ user: meJson(u) });
}));

export default r;
