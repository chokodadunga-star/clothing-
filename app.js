import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pickGateway } from '../gateways/index.js';
import { sampleProducts } from '../seed/products.js';
import { defaultSettings } from '../seed/settings.js';
import { limiter, readSession } from './auth.js';
import { openDb } from './db.js';
import { sweepExpired } from './orders.js';
import { adminRoutes } from './routes/admin.js';
import { apiRoutes } from './routes/api.js';
import { storeRoutes } from './routes/store.js';
import { HttpError } from './util.js';
import { errorPage } from './views/pages.js';

const MIME = {
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const compile = (pattern) => {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/[.]/g, '\\.').replace(/:([a-z]+)/gi, (_, k) => { keys.push(k); return '([^/]+)'; })}/?$`);
  return { re, keys };
};

class Ctx {
  constructor(app, req, res) {
    Object.assign(this, { app, req, res, db: app.db, env: app.env, gateway: app.gateway, isProd: app.isProd });
    this.url = new URL(req.url, 'http://local');
    this.query = this.url.searchParams;
    this.params = {};
  }

  get settings() { return this.db.get('settings'); }

  get ip() {
    const hops = this.env.TRUST_PROXY ? String(this.req.headers['x-forwarded-for'] || '').split(',') : [];
    return hops.at(-1)?.trim() || this.req.socket.remoteAddress || '';
  }

  /** The shop's public address, used in emails and payment return links. */
  get origin() {
    return (this.env.SITE_URL || `http://${this.req.headers.host || 'localhost'}`).replace(/\/+$/, '');
  }

  get secure() { return this.origin.startsWith('https://'); }

  cookie(name) {
    const hit = String(this.req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${name}=`));
    return hit ? decodeURIComponent(hit.slice(name.length + 1)) : '';
  }

  setCookie(name, value, { maxAge = 0, strict = false } = {}) {
    const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', `SameSite=${strict ? 'Strict' : 'Lax'}`, `Max-Age=${maxAge}`];
    if (this.secure) parts.push('Secure');
    this.res.appendHeader('Set-Cookie', parts.join('; '));
  }

  get customer() {
    const s = readSession(this.db, 'customer', this.cookie('tb_account'));
    return (s && this.db.get('customers').find((c) => c.id === s.userId)) || null;
  }

  get isAdmin() { return Boolean(readSession(this.db, 'admin', this.cookie('tb_admin'))); }

  limit(name, max, windowMs, message = 'Too many tries. Please wait a few minutes.') {
    if (!this.app.allow(`${name}|${this.ip}`, max, windowMs)) throw new HttpError(429, message);
  }

  async raw(limit = 200_000) {
    if (this.body) return this.body;
    const chunks = [];
    let size = 0;
    for await (const chunk of this.req) {
      size += chunk.length;
      if (size > limit) throw new HttpError(413, 'That is too large to send.');
      chunks.push(chunk);
    }
    this.body = Buffer.concat(chunks);
    return this.body;
  }

  async json(limit) {
    if (!/^application\/json/i.test(this.req.headers['content-type'] || '')) throw new HttpError(415, 'Send JSON.');
    try {
      const data = JSON.parse((await this.raw(limit)).toString('utf8') || '{}');
      if (data && typeof data === 'object' && !Array.isArray(data)) return data;
    } catch (err) {
      if (err instanceof HttpError) throw err;
    }
    throw new HttpError(400, 'That request could not be read.');
  }

  send(status, body, type, headers = {}) {
    const { res, req } = this;
    let data = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
    const head = { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers };
    const squash = /^(text|application\/(json|xml)|image\/svg)/.test(type) && data.length > 1024;
    if (squash && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      data = zlib.gzipSync(data);
      head['Content-Encoding'] = 'gzip';
    }
    if (squash) head.Vary = 'Accept-Encoding';
    res.writeHead(status, { ...head, 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  }

  page(markup, status = 200) { this.send(status, markup, 'text/html; charset=utf-8'); }
  reply(data, status = 200) { this.send(status, JSON.stringify(data), 'application/json; charset=utf-8'); }

  go(to, status = 303) {
    this.res.writeHead(status, { Location: to, 'Cache-Control': 'no-store' });
    this.res.end();
  }
}

/** Adds settings that a newer version needs. Never changes anything the owner already has. */
function addMissing(have, want) {
  let added = false;
  for (const [key, value] of Object.entries(want)) {
    if (!(key in have)) {
      have[key] = value;
      added = true;
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      added = addMissing(have[key], value) || added;
    }
  }
  return added;
}

export function createApp({ root, dataDir, env }) {
  const db = openDb(dataDir, {
    settings: defaultSettings, products: sampleProducts, orders: [], customers: [], sessions: {}, reviews: [],
    messages: [], subscribers: [], outbox: [], admin: { password: '' }, meta: { lastOrder: 1000 }, resets: {},
  });
  addMissing(db.get('settings'), defaultSettings()) && db.save('settings');
  const isProd = env.NODE_ENV === 'production';
  const publicDir = path.join(root, 'public');
  const app = { db, env, isProd, root, gateway: pickGateway(env), allow: limiter(), setupCode: '' };

  // Nobody can claim the admin page of a live site without the code printed in its log.
  if (!db.get('admin').password) app.setupCode = crypto.randomBytes(4).toString('hex');

  const versions = new Map();
  app.asset = (file) => {
    const full = path.join(publicDir, file);
    const mtime = fs.statSync(full).mtimeMs;
    const hit = versions.get(file);
    if (hit?.mtime === mtime) return hit.url;
    const url = `${file}?v=${crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex').slice(0, 10)}`;
    versions.set(file, { mtime, url });
    return url;
  };

  const list = (key) => (app.gateway.csp?.[key] || []).join(' ');
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${list('script')}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src 'self' data: blob: ${list('img')}`,
    `connect-src 'self' ${list('connect')}`,
    `frame-src 'self' ${list('frame')}`,
    `form-action 'self' ${list('form')}`,
    "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  ].map((s) => s.trim()).join('; ');

  const routes = [...storeRoutes, ...apiRoutes, ...adminRoutes].map(([method, pattern, run, opts = {}]) => ({ method, run, opts, ...compile(pattern) }));

  function serveFile(ctx, base, name, cache) {
    const file = path.join(base, path.normalize(`/${name}`));
    if (!file.startsWith(base + path.sep)) return false;
    const type = MIME[path.extname(file).toLowerCase()];
    let stat;
    try { stat = fs.statSync(file); } catch { return false; }
    if (!type || !stat.isFile()) return false;
    const tag = `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
    if (ctx.req.headers['if-none-match'] === tag) {
      ctx.res.writeHead(304, { ETag: tag, 'Cache-Control': cache });
      ctx.res.end();
    } else {
      ctx.send(200, fs.readFileSync(file), type, { ETag: tag, 'Cache-Control': cache });
    }
    return true;
  }

  async function dispatch(ctx) {
    const { req } = ctx;
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    let pathname;
    try { pathname = decodeURIComponent(ctx.url.pathname); } catch { throw new HttpError(400, 'That address is not valid.'); }

    if (method === 'GET') {
      if (pathname.startsWith('/uploads/')) {
        if (serveFile(ctx, path.join(dataDir, 'uploads'), pathname.slice(9), 'public, max-age=31536000, immutable')) return;
        throw new HttpError(404, 'That photo was not found.');
      }
      const cache = !isProd ? 'no-cache' : ctx.query.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=600';
      if (/\.\w+$/.test(pathname) && serveFile(ctx, publicDir, pathname, cache)) return;
    }

    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.re.exec(pathname);
      if (!m) continue;
      ctx.params = Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1]]));
      // Other websites may not post to the shop. Payment gateways are the one exception.
      if (method !== 'GET' && !r.opts.external) {
        const from = req.headers.origin;
        if (from && from !== 'null' ? new URL(from).host !== req.headers.host : req.headers['sec-fetch-site'] === 'cross-site') {
          throw new HttpError(403, 'That request came from another website.');
        }
      }
      if (r.opts.admin && !ctx.isAdmin) throw new HttpError(401, 'Please sign in again.');
      await r.run(ctx);
      return;
    }
    throw new HttpError(404, 'We couldn’t find that page.');
  }

  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    const ctx = new Ctx(app, req, res);
    if (isProd && ctx.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      await dispatch(ctx);
    } catch (err) {
      const known = err instanceof HttpError;
      if (!known) console.error(`${req.method} ${ctx.url.pathname}:`, err);
      if (res.headersSent) return res.destroy();
      const status = known ? err.status : 500;
      const message = known ? err.message : 'Something went wrong on our side. Please try again.';
      if (ctx.url.pathname.startsWith('/api/')) ctx.reply({ error: message, ...(known ? err.extra : {}) }, status);
      else ctx.page(errorPage(ctx, status, message), status);
    }
  }

  sweepExpired(db);
  setInterval(() => {
    try { sweepExpired(db); } catch (err) { console.error('Stock check failed:', err); }
  }, 60_000).unref();

  return Object.assign(app, { handle });
}
