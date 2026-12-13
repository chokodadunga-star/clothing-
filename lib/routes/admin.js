import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { checkPassword, endAllSessions, endSession, hashPassword, passwordProblem, startSession } from '../auth.js';
import { sendEmail, shippedEmail } from '../email.js';
import { sketchOf } from '../catalog.js';
import { STATUS, updateOrder } from '../orders.js';
import { HttpError, isHex, line, rupees, safeUrl, sameText, slugify, text, todayIN, uid } from '../util.js';
import { adminGate, adminShell } from '../views/admin.js';

const MIN = 60_000;

/* ---------- Cleaning what the owner types, so a typo can't break the shop ---------- */

const str = (max) => (v) => line(v, max);
const long = (max) => (v) => text(v, max);
const num = (min, max) => (v) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.round(Number(v) * 100) / 100)) : min);
const whole = (min, max) => (v) => Math.trunc(num(min, max)(v));
const bool = (v) => v === true;
const link = (v) => safeUrl(line(v, 300));
const photo = (v) => (/^\/uploads\/[\w-]+\.(jpg|png|webp|avif)$/.test(String(v)) ? v : '');
const colour = (v) => (isHex(v) ? v.toLowerCase() : '#2f22c9');
const code = (v) => line(v, 30).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
const pick = (...allowed) => (v) => (allowed.includes(v) ? v : allowed[0]);
const list = (shape, max) => (v) => (Array.isArray(v) ? v.slice(0, max).map((x) => apply(shape, x)) : []);

/** Keeps "inside" links sane: no missing parents, no loops, and never more than three levels. */
function tidyTree(all) {
  const find = (h) => all.find((c) => c.handle === h);
  const cats = (c) => c && c.rule === 'category';
  for (const c of all) if (!cats(c) || c.parent === c.handle || !cats(find(c.parent))) c.parent = '';
  for (const c of all) {
    const seen = [c.handle];
    for (let up = find(c.parent); up; up = find(up.parent)) {
      if (seen.includes(up.handle) || seen.length >= 3) { c.parent = ''; break; }
      seen.push(up.handle);
    }
  }
  return all;
}

const apply = (shape, v) => (typeof shape === 'function' ? shape(v) : Object.fromEntries(Object.entries(shape).map(([k, s]) => [k, apply(s, v?.[k])])));

const SETTINGS = {
  brand: { name: str(40), tagline: str(120), logo: photo, description: str(200) },
  announcements: (v) => list(str(120), 8)(v).filter(Boolean),
  menu: (v) => list({ label: str(30), link }, 16)(v).filter((m) => m.label && m.link),
  collections: (v) =>
    tidyTree(
      list({ handle: slugify, title: str(50), parent: slugify, description: str(200), image: photo, rule: pick('category', 'tag', 'maxPrice', 'all'), value: str(40) }, 120)(v)
        .map((c) => ({ ...c, handle: c.handle || slugify(c.title) }))
        .filter((c, i, all) => c.title && all.findIndex((x) => x.handle === c.handle) === i),
    ),
  home: {
    slides: list({ heading: str(80), text: str(180), button: str(30), link, image: photo, colour }, 8),
    categories: (v) => list(slugify, 20)(v).filter(Boolean),
    rows: list({ title: str(60), collection: slugify, style: pick('grid', 'slider'), count: whole(1, 30) }, 10),
    banners: list({ heading: str(60), text: str(120), link, image: photo, colour }, 6),
    occasions: list({ heading: str(40), link, image: photo, colour }, 6),
    faqs: (v) => list({ q: str(140), a: long(800) }, 14)(v).filter((f) => f.q && f.a),
  },
  offers: {
    multiBuy: { enabled: bool, minItems: whole(2, 20), percent: num(0, 90) },
    newsletterCoupon: code,
    coupons: (v) => list({ code, percent: num(0, 90), flat: num(0, 100000), minSpend: num(0, 1000000), expires: (d) => (/^\d{4}-\d\d-\d\d$/.test(d) ? d : ''), oncePerCustomer: bool, active: bool }, 60)(v).filter((c) => c.code),
  },
  shipping: {
    standard: { label: str(40), fee: num(0, 10000), freeOver: num(0, 1000000), minDays: whole(0, 60), maxDays: whole(0, 60) },
    express: { enabled: bool, label: str(40), fee: num(0, 10000), minDays: whole(0, 60), maxDays: whole(0, 60) },
    remoteExtraDays: whole(0, 30),
    cod: { enabled: bool, fee: num(0, 10000), maxOrder: num(0, 1000000) },
  },
  returns: { days: whole(0, 60), refundDays: whole(1, 60) },
  contact: { legalName: str(100), email: str(120), phone: str(20), whatsapp: str(20), address: long(300), hours: str(80), grievanceOfficer: str(100), gstin: str(20) },
  social: { instagram: link, facebook: link, youtube: link, pinterest: link },
  sizeGuide: {
    note: str(200),
    tables: (v) =>
      list({ title: str(40), collection: slugify, columns: (x) => list(str(20), 6)(x).filter(Boolean), rows: (x) => list({ size: str(20), values: list(str(10), 6) }, 24)(x).filter((r) => r.size) }, 8)(v)
        .filter((t) => t.title && t.columns.length),
  },
  reviews: { needApproval: bool },
  pagesChecked: bool,
  pages: (v) =>
    list({ handle: slugify, title: str(60), group: pick('policy', 'help', 'hidden'), body: long(20000), updated: str(10) }, 24)(v)
      .map((p) => ({ ...p, handle: p.handle || slugify(p.title) }))
      .filter((p, i, all) => p.title && all.findIndex((x) => x.handle === p.handle) === i),
};

function cleanProduct(db, input, before) {
  const s = db.get('settings');
  const groups = s.collections.filter((c) => c.rule === 'category').map((c) => c.handle);
  const tags = [...new Set(s.collections.filter((c) => c.rule === 'tag').map((c) => c.value))];
  const sizes = [...new Set((Array.isArray(input.sizes) ? input.sizes : []).map((x) => line(x, 16)).filter(Boolean))].slice(0, 20);
  const seen = new Set();
  const colors = (Array.isArray(input.colors) ? input.colors : []).slice(0, 20).flatMap((c) => {
    const name = line(c?.name, 30);
    const key = slugify(name);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [{
      name,
      hex: colour(c.hex),
      images: (Array.isArray(c.images) ? c.images : []).map(photo).filter(Boolean).slice(0, 30),
      stock: Object.fromEntries(sizes.map((z) => [z, whole(0, 100000)(c.stock?.[z])])),
    }];
  });
  const p = {
    id: before?.id || uid('p_'),
    handle: '',
    title: line(input.title, 120),
    status: input.status === 'draft' ? 'draft' : 'active',
    // A quick price change keeps a sample marked as a sample. Saving it in the editor makes it yours.
    sample: Boolean(before?.sample && input.sample === true),
    categories: (Array.isArray(input.categories) ? input.categories : []).filter((c) => groups.includes(c)),
    tags: (Array.isArray(input.tags) ? input.tags : []).filter((t) => tags.includes(t)),
    price: num(0, 10_000_000)(input.price),
    compareAt: Number(input.compareAt) > 0 ? num(0, 10_000_000)(input.compareAt) : null,
    description: text(input.description, 5000),
    details: (Array.isArray(input.details) ? input.details : []).slice(0, 30).map((d) => ({ label: line(d?.label, 40), value: text(d?.value, 400) })).filter((d) => d.label && d.value),
    sizes,
    colors,
    createdAt: before?.createdAt || new Date().toISOString(),
    ...(before?.art ? { art: before.art } : {}),
  };
  const fields = {};
  if (!p.title) fields.title = 'Give the product a name.';
  // An empty price is allowed: the piece shows as "Price coming soon" and can't be bought.
  if (!(p.price > 0)) p.compareAt = null;
  if (p.compareAt && p.compareAt <= p.price) fields.compareAt = 'This must be higher than the selling price. Leave it empty if there is no discount.';
  if (!sizes.length) fields.sizes = 'Choose at least one size.';
  if (!colors.length) fields.colors = 'Add at least one colour and give it a name.';
  if (Object.keys(fields).length) throw new HttpError(422, Object.values(fields)[0], { fields });

  const base = slugify(input.handle) || before?.handle || slugify(p.title) || 'product';
  const others = new Set(db.get('products').filter((x) => x.id !== p.id).map((x) => x.handle));
  let handle = base;
  for (let i = 2; others.has(handle); i++) handle = `${base}-${i}`;
  p.handle = handle;
  return p;
}

/* ---------- What still needs doing before the shop goes live ---------- */

function checklist(ctx) {
  const s = ctx.settings;
  const products = ctx.db.get('products');
  const live = products.filter((p) => p.status === 'active');
  const samples = products.filter((p) => p.sample).length;
  const bare = live.filter((p) => !p.sample && p.colors.some((c) => !c.images.length)).length;
  const unpriced = live.filter((p) => !(p.price > 0)).length;
  const g = ctx.gateway;
  const missing = [['legalName', 'business name'], ['email', 'email'], ['phone', 'phone'], ['address', 'address']].filter(([k]) => !s.contact[k]).map(([, l]) => l);
  return [
    { done: !samples && live.length > 0, title: 'Put in your own clothes', text: samples ? `${samples} sample products are still in the shop. Edit them or remove them all.` : live.length ? `${live.length} products are in the shop.` : 'Add your first product.', view: 'products' },
    { done: !samples && !bare && live.length > 0, title: 'Add your photos', text: bare ? `${bare} of your products have a colour with no photos.` : samples ? 'Sample products show drawn cloth until you upload photos.' : 'Every colour has photos.', view: 'products' },
    { done: live.length > 0 && !unpriced && !samples, title: 'Set your prices and stock', text: unpriced ? `${unpriced} products have no price. They show as “Price coming soon” and can’t be bought.` : samples ? 'Sample prices are made up.' : 'Every product has a price.', view: 'products' },
    { done: g.ready && g.live, title: 'Connect your payment gateway', text: g.ready && g.live ? `${g.name} is connected.` : g.live ? `${g.name} is chosen, but these values are missing in .env: ${g.missing.join(', ')}` : 'Only test payments work now. Put your gateway keys in the .env file. The README shows how.', view: '' },
    { done: !missing.length, title: 'Fill in your contact details', text: missing.length ? `Still missing: ${missing.join(', ')}. Shoppers and payment gateways look for these.` : 'All filled in.', view: 'details' },
    { done: s.pagesChecked, title: 'Read your policy pages', text: s.pagesChecked ? 'You marked these as checked.' : 'Shipping, returns, privacy and terms are drafts. Change them to match how you work.', view: 'pages' },
    { done: Boolean(ctx.env.RESEND_API_KEY && ctx.env.EMAIL_FROM), title: 'Connect email', text: ctx.env.RESEND_API_KEY && ctx.env.EMAIL_FROM ? 'Order emails are being sent.' : 'Order emails are saved under Messages and are not sent yet. Add an email key in .env to send them.', view: 'messages' },
    { done: /^https:\/\//.test(ctx.env.SITE_URL || ''), title: 'Set your website address', text: /^https:\/\//.test(ctx.env.SITE_URL || '') ? ctx.env.SITE_URL : 'Put your real address in .env as SITE_URL when you go live.', view: '' },
  ];
}

const adminOrder = ({ key, checkoutId, stockHeld, ...o }) => ({ ...o, statusLabel: STATUS[o.status] });

const snapshot = (ctx) => ({
  settings: ctx.settings,
  products: ctx.db.get('products'),
  sketches: Object.fromEntries(ctx.db.get('products').map((p) => [p.id, sketchOf(p)])),
  orders: ctx.db.get('orders').filter((o) => o.status !== 'expired').slice(0, 1000).map(adminOrder),
  reviews: ctx.db.get('reviews').slice(0, 500),
  messages: ctx.db.get('messages').slice(0, 500),
  subscribers: ctx.db.get('subscribers'),
  outbox: ctx.db.get('outbox').slice(0, 60),
  checklist: checklist(ctx),
  statuses: STATUS,
  gateway: { name: ctx.gateway.name, ready: ctx.gateway.ready, live: ctx.gateway.live },
});

/* ---------- Uploaded photos ---------- */

const kindOf = (b) => {
  if (b.length < 16) return '';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (b.toString('latin1', 4, 8) === 'ftyp' && /avif|avis/.test(b.toString('latin1', 8, 12))) return 'avif';
  return '';
};

/** The first password can be set freely only from this same computer, while the shop is not live. */
const isLocal = (ctx) =>
  !ctx.isProd &&
  ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ctx.req.socket.remoteAddress) &&
  !ctx.req.headers['x-forwarded-for'] && !ctx.req.headers.forwarded &&
  /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(ctx.req.headers.host || '');

const signIn = (ctx) => {
  const { sid, maxAge } = startSession(ctx.db, 'admin', 'owner');
  ctx.setCookie('tb_admin', sid, { maxAge, strict: true });
};

const own = { admin: true };
const cell = (v) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export const adminRoutes = [
  ['GET', '/admin', (ctx) => {
    const first = !ctx.db.get('admin').password;
    if (first) return ctx.page(adminGate(ctx, { mode: 'setup', needCode: !isLocal(ctx) }));
    return ctx.page(ctx.isAdmin ? adminShell(ctx) : adminGate(ctx, { mode: 'login' }));
  }],

  ['POST', '/api/admin/setup', async (ctx) => {
    ctx.limit('admin', 10, 10 * MIN);
    const admin = ctx.db.get('admin');
    if (admin.password) throw new HttpError(409, 'A password is already set. Sign in instead.');
    const input = await ctx.json();
    if (!isLocal(ctx) && !sameText(line(input.code, 20), ctx.app.setupCode)) throw new HttpError(403, 'That setup code isn’t right. It is printed where the shop was started.');
    const problem = passwordProblem(input.password);
    if (problem) throw new HttpError(422, problem, { fields: { password: problem } });
    admin.password = await hashPassword(input.password);
    ctx.db.save('admin');
    ctx.app.setupCode = '';
    signIn(ctx);
    ctx.reply({ ok: true });
  }],

  ['POST', '/api/admin/login', async (ctx) => {
    ctx.limit('admin', 10, 10 * MIN);
    if (!(await checkPassword((await ctx.json()).password, ctx.db.get('admin').password))) throw new HttpError(401, 'That password isn’t right.');
    signIn(ctx);
    ctx.reply({ ok: true });
  }],

  ['POST', '/api/admin/logout', (ctx) => {
    endSession(ctx.db, ctx.cookie('tb_admin'));
    ctx.setCookie('tb_admin', '', { strict: true });
    ctx.reply({ ok: true });
  }, own],

  ['POST', '/api/admin/password', async (ctx) => {
    ctx.limit('admin', 10, 10 * MIN);
    const input = await ctx.json();
    const admin = ctx.db.get('admin');
    if (!(await checkPassword(input.current, admin.password))) throw new HttpError(422, 'Your current password isn’t right.');
    const problem = passwordProblem(input.next);
    if (problem) throw new HttpError(422, problem);
    admin.password = await hashPassword(input.next);
    ctx.db.save('admin');
    endAllSessions(ctx.db, 'admin', 'owner');
    signIn(ctx);
    ctx.reply({ ok: true });
  }, own],

  ['GET', '/api/admin/data', (ctx) => ctx.reply(snapshot(ctx)), own],

  ['POST', '/api/admin/products', async (ctx) => {
    const input = await ctx.json(1_000_000);
    const products = ctx.db.get('products');
    const at = products.findIndex((p) => p.id === input.id);
    if (input.id && at < 0) throw new HttpError(404, 'That product was deleted. Add it as a new one.');
    const product = cleanProduct(ctx.db, input, products[at]);
    if (at < 0) products.unshift(product); else products[at] = product;
    ctx.db.save('products');
    ctx.reply({ product, checklist: checklist(ctx) });
  }, own],

  ['POST', '/api/admin/products/many', async (ctx) => {
    const { ids, price, compareAt, stock } = await ctx.json(1_000_000);
    const want = new Set(Array.isArray(ids) ? ids : []);
    const given = (v) => v !== undefined && v !== null && v !== '';
    if (!want.size || ![price, compareAt, stock].some(given)) throw new HttpError(422, 'Type a price or stock first.');
    const changed = ctx.db.get('products').filter((p) => want.has(p.id));
    for (const p of changed) {
      if (given(price)) p.price = num(0, 10_000_000)(price);
      if (given(compareAt)) p.compareAt = num(0, 10_000_000)(compareAt);
      if (!(p.compareAt > p.price) || !p.price) p.compareAt = null;
      if (given(stock)) for (const c of p.colors) c.stock = Object.fromEntries(p.sizes.map((z) => [z, whole(0, 100000)(stock)]));
    }
    ctx.db.save('products');
    ctx.reply({ products: changed, checklist: checklist(ctx) });
  }, own],

  ['POST', '/api/admin/products/:id/delete', (ctx) => {
    const left = ctx.db.get('products').filter((p) => p.id !== ctx.params.id);
    ctx.db.set('products', left);
    ctx.reply({ checklist: checklist(ctx) });
  }, own],

  ['POST', '/api/admin/samples/delete', (ctx) => {
    ctx.db.set('products', ctx.db.get('products').filter((p) => !p.sample));
    ctx.reply(snapshot(ctx));
  }, own],

  ['POST', '/api/admin/upload', async (ctx) => {
    const data = await ctx.raw(12_000_000);
    const kind = kindOf(data);
    if (!kind) throw new HttpError(415, 'Use a JPG, PNG, WebP or AVIF photo.');
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${kind}`;
    fs.writeFileSync(path.join(ctx.db.dir, 'uploads', name), data);
    ctx.reply({ url: `/uploads/${name}` });
  }, own],

  ['POST', '/api/admin/settings', async (ctx) => {
    const next = apply(SETTINGS, await ctx.json(2_000_000));
    if (!next.brand.name) throw new HttpError(422, 'Your shop needs a name.');
    // "Last updated" moves only when the words on that page really changed.
    const before = new Map(ctx.settings.pages.map((p) => [p.handle, p]));
    for (const p of next.pages) {
      const old = before.get(p.handle);
      p.updated = old && old.body === p.body && old.title === p.title ? old.updated || todayIN() : todayIN();
    }
    for (const k of ['standard', 'express']) if (next.shipping[k].maxDays < next.shipping[k].minDays) next.shipping[k].maxDays = next.shipping[k].minDays;
    ctx.db.set('settings', next);
    ctx.reply({ settings: next, checklist: checklist(ctx) });
  }, own],

  ['POST', '/api/admin/orders/:id', async (ctx) => {
    const input = await ctx.json();
    const was = ctx.db.get('orders').find((o) => o.id === ctx.params.id)?.status;
    const order = updateOrder(ctx.db, ctx.params.id, input);
    if (order.status === 'shipped' && was !== 'shipped') {
      await sendEmail(ctx, shippedEmail(ctx.settings, order, `${ctx.origin}/order/${order.id}?key=${order.key}`));
    }
    ctx.reply({ order: adminOrder(order), products: ctx.db.get('products'), outbox: ctx.db.get('outbox').slice(0, 60) });
  }, own],

  ['POST', '/api/admin/reviews/:id', async (ctx) => {
    const { action } = await ctx.json();
    const reviews = ctx.db.get('reviews');
    const r = reviews.find((x) => x.id === ctx.params.id);
    if (!r) throw new HttpError(404, 'That review was not found.');
    if (action === 'delete') ctx.db.set('reviews', reviews.filter((x) => x !== r));
    else { r.status = action === 'approve' ? 'approved' : 'hidden'; ctx.db.save('reviews'); }
    ctx.reply({ reviews: ctx.db.get('reviews') });
  }, own],

  ['POST', '/api/admin/messages/:id', async (ctx) => {
    const { action } = await ctx.json();
    const messages = ctx.db.get('messages');
    const m = messages.find((x) => x.id === ctx.params.id);
    if (!m) throw new HttpError(404, 'That message was not found.');
    if (action === 'delete') ctx.db.set('messages', messages.filter((x) => x !== m));
    else { m.read = action === 'read'; ctx.db.save('messages'); }
    ctx.reply({ messages: ctx.db.get('messages') });
  }, own],

  ['GET', '/api/admin/orders.csv', (ctx) => {
    const head = ['Order', 'Date', 'Status', 'Payment', 'Payment status', 'Name', 'Phone', 'Email', 'Address', 'City', 'State', 'PIN', 'Items', 'Total', 'Courier', 'Tracking'];
    const rows = ctx.db.get('orders').filter((o) => !['expired', 'pending_payment'].includes(o.status)).map((o) => [
      o.id, o.createdAt, STATUS[o.status], o.payment.method, o.payment.status, `${o.customer.firstName} ${o.customer.lastName}`, o.customer.phone, o.customer.email,
      [o.customer.address1, o.customer.address2].filter(Boolean).join(', '), o.customer.city, o.customer.state, o.customer.pin,
      o.items.map((i) => `${i.title} ${i.colorName} ${i.size} x${i.qty}`).join('; '), rupees(o.totals.total).replace(/[₹,]/g, ''), o.tracking.courier, o.tracking.number,
    ]);
    ctx.send(200, `﻿${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`, 'text/csv; charset=utf-8', { 'Content-Disposition': 'attachment; filename="orders.csv"' });
  }, own],
];
