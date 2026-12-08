import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { User } from '../models/index.js';
import { fail } from './util.js';

const secure = process.env.NODE_ENV === 'production';
if (secure && Buffer.byteLength(process.env.JWT_SECRET || '') < 32) {
  throw new Error('В production JWT_SECRET должен содержать не менее 32 байт');
}
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const COOKIE = 'ruege_token';

export function setAuthCookie(res, user) {
  const token = jwt.sign({ uid: String(user._id), version: user.sessionVersion || 0 }, SECRET, { algorithm: 'HS256', expiresIn: '60d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, maxAge: 60 * 86400 * 1000 });
}
export function clearAuthCookie(res) { res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure }); }

export async function loadUser(req, res, next) {
  try {
    const t = req.cookies?.[COOKIE];
    if (t) {
      const { uid, version } = jwt.verify(t, SECRET, { algorithms: ['HS256'] });
      const account = await User.findById(uid).select('-passwordHash');
      if (account && (account.sessionVersion || 0) === (version || 0)) req.user = account;
    }
  } catch { /* неверный токен — гость */ }
  // ключ гостя, чтобы гости могли продолжать свои попытки
  let gk = req.cookies?.ruege_guest;
  if (typeof gk !== 'string' || !/^[a-f0-9]{24}$/.test(gk)) {
    gk = crypto.randomBytes(12).toString('hex');
    res.cookie('ruege_guest', gk, { httpOnly: true, sameSite: 'lax', secure, maxAge: 365 * 86400 * 1000 });
  }
  req.guestKey = gk;
  next();
}

export const isTeacher = (u) => !!u && (u.role === 'teacher' || u.role === 'admin');
export const isAdmin = (u) => !!u && u.role === 'admin';

export function requireAuth(req, res, next) {
  if (!req.user) return next(Object.assign(new Error('Нужно войти в аккаунт'), { status: 401 }));
  next();
}
export function requireTeacher(req, res, next) {
  if (!isTeacher(req.user)) return next(Object.assign(new Error('Доступно только учителям'), { status: 403 }));
  next();
}
export function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) return next(Object.assign(new Error('Доступно только администраторам'), { status: 403 }));
  next();
}
export function ownerOrAdmin(user, doc, field = 'author') {
  if (!user) fail(401, 'Нужно войти в аккаунт');
  if (isAdmin(user)) return true;
  if (String(doc[field]?._id || doc[field]) !== String(user._id)) fail(403, 'Нет доступа');
  return true;
}
