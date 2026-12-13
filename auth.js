import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { sha256, token } from './util.js';

const scrypt = promisify(crypto.scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(password), salt, 64, COST);
  return `${salt.toString('base64')}.${key.toString('base64')}`;
}

export async function checkPassword(password, stored) {
  // Do the same work when there is no account, so timing doesn't reveal who has one.
  const [salt, key] = String(stored || `${'A'.repeat(22)}==.${'A'.repeat(86)}==`).split('.').map((s) => Buffer.from(s, 'base64'));
  const tried = await scrypt(String(password), salt, 64, COST);
  return Boolean(stored) && key.length === tried.length && crypto.timingSafeEqual(key, tried);
}

export const passwordProblem = (p) => {
  const s = String(p ?? '');
  if (s.length < 8) return 'Use at least 8 characters.';
  if (s.length > 200) return 'Use fewer than 200 characters.';
  return '';
};

const DAYS = { admin: 7, customer: 60 };

export function startSession(db, kind, userId) {
  const sid = token();
  const sessions = db.get('sessions');
  const t = Date.now();
  for (const [k, s] of Object.entries(sessions)) if (s.expires < t) delete sessions[k];
  const maxAge = DAYS[kind] * 86400;
  sessions[sha256(sid)] = { kind, userId, expires: t + maxAge * 1000 };
  db.save('sessions');
  return { sid, maxAge };
}

export function readSession(db, kind, sid) {
  if (!sid) return null;
  const s = db.get('sessions')[sha256(sid)];
  return s && s.kind === kind && s.expires > Date.now() ? s : null;
}

export function endSession(db, sid) {
  if (!sid) return;
  const sessions = db.get('sessions');
  if (delete sessions[sha256(sid)]) db.save('sessions');
}

export function endAllSessions(db, kind, userId) {
  const sessions = db.get('sessions');
  for (const [k, s] of Object.entries(sessions)) if (s.kind === kind && s.userId === userId) delete sessions[k];
  db.save('sessions');
}

/** Simple limiter: so many tries per window for each visitor. */
export function limiter() {
  const hits = new Map();
  return (bucket, max, windowMs) => {
    const t = Date.now();
    if (hits.size > 5000) for (const [k, list] of hits) if (list.at(-1) < t - 36e5) hits.delete(k);
    const list = (hits.get(bucket) || []).filter((x) => x > t - windowMs);
    if (list.length >= max) return false;
    list.push(t);
    hits.set(bucket, list);
    return true;
  };
}
