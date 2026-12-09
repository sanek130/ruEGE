import crypto from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode(len = 6) {
  const b = crypto.randomBytes(len);
  return Array.from(b, (x) => ALPH[x % ALPH.length]).join('');
}

// Текущая дата по Москве (MSK = UTC+3, без перехода на летнее время)
export function dayKey(d = new Date()) {
  return new Date(d.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

export function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export const clampStr = (s, n = 10000) => String(s ?? '').slice(0, n);
