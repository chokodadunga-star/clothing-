import crypto from 'node:crypto';

/* ---------- HTML templates that escape everything by default ---------- */

export class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const out = (v) => {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(out).join('');
  return esc(v);
};

export const html = (strings, ...vals) =>
  new Safe(strings.reduce((acc, s, i) => acc + s + (i < vals.length ? out(vals[i]) : ''), ''));

export const raw = (s) => new Safe(String(s));

export const jsonScript = (id, data) =>
  raw(`<script type="application/json" id="${esc(id)}">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);

/* ---------- Money. Prices are typed in rupees, all maths is in paise. ---------- */

const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

export const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);
export const rupees = (paise) => (paise % 100 ? exact.format(paise / 100) : whole.format(paise / 100));

/* ---------- Dates, shown in Indian time ---------- */

export const dateIN = (d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...opts }).format(new Date(d));

export const todayIN = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export const longDate = (d) => dateIN(d, { day: 'numeric', month: 'long', year: 'numeric' });

/* ---------- Small helpers ---------- */

export const slugify = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const uid = (prefix = '') => prefix + crypto.randomBytes(8).toString('hex');
export const token = () => crypto.randomBytes(24).toString('base64url');
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

export const sameText = (a, b) => {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const clampInt = (v, min, max, fallback = min) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export const text = (v, max = 200) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
export const line = (v, max = 200) => text(v, max).replace(/\s+/g, ' ');

export const isEmail = (v) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(String(v ?? '')) && String(v).length <= 120;

export const phoneIN = (v) => {
  const digits = String(v ?? '').replace(/\D/g, '').replace(/^(?:0|91)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
};

/** Only lets through links that are safe to put in an href. */
export const safeUrl = (v, fallback = '') => {
  const s = String(v ?? '').trim();
  if (/^\/(?!\/)/.test(s) || /^#/.test(s)) return s;
  return /^(https?:\/\/|mailto:|tel:)/i.test(s) ? s : fallback;
};

export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v ?? ''));

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
