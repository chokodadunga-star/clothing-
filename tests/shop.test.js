import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../lib/app.js';
import { sweepExpired } from '../lib/orders.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cleanup = [];
after(() => cleanup.forEach((fn) => fn()));

/** Starts a separate shop with its own empty data folder, so tests never touch the real one. */
async function shop(env = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-test-'));
  const app = createApp({ root, dataDir, env: { NODE_ENV: 'development', PAYMENT_GATEWAY: 'test', ...env } });
  const server = http.createServer(app.handle);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const base = `http://127.0.0.1:${server.address().port}`;
  cleanup.push(() => { server.closeAllConnections(); server.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  let cookies = '';
  const call = async (url, { body, headers = {}, method, raw } = {}) => {
    const res = await fetch(base + url, {
      method: method || (body === undefined ? 'GET' : 'POST'), redirect: 'manual',
      headers: { ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...(cookies ? { Cookie: cookies } : {}), ...headers },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const name = pair.split('=')[0];
      cookies = [...cookies.split('; ').filter((x) => x && !x.startsWith(`${name}=`)), pair].join('; ');
    }
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* a page, not JSON */ }
    return { status: res.status, text, data, headers: res.headers };
  };
  return { app, db: app.db, base, dataDir, call, forget: () => { cookies = ''; } };
}

const customer = { email: 'arjun@example.com', phone: '9876543210', firstName: 'Arjun', lastName: 'Rao', address1: '12 MG Road', address2: '', city: 'Bengaluru', state: 'Karnataka', pin: '560001' };
const item = { id: 'p005', color: 'charcoal', size: 'M', qty: 1 };
const order = (over = {}) => ({ items: [item], customer, payment: 'cod', shipping: 'standard', checkoutId: crypto.randomUUID(), ...over });
const stock = (db, id = 'p005', c = 0, size = 'M') => db.get('products').find((p) => p.id === id).colors[c].stock[size];

async function place(s, over = {}) {
  const o = order(over);
  const q = (await s.call('/api/quote', { body: { ...o, ...customer } })).data;
  return s.call('/api/orders', { body: { expectedTotal: q.total, ...o } });
}

test('every page opens', async () => {
  const s = await shop();
  for (const url of ['/', '/collections/all', '/collections/topwear', '/collections/oxford-shirts', '/collections/under-999', '/products/hoodie-01', '/products/jeans-01?color=indigo', '/search?q=tee', '/search', '/cart', '/checkout', '/wishlist', '/track', '/account', '/contact', '/pages/about', '/pages/pricing', '/pages/refund-policy', '/pages/privacy-policy', '/pages/terms-and-conditions', '/pages/shipping-policy', '/admin', '/robots.txt', '/sitemap.xml', '/mark.svg', '/art/product/x.svg?c=ff0000', '/art/rack/x.svg?items=shirt.check-6d202e_nonsense-zz_tee-ecebe8', '/art/product/y.svg?g=nonsense.other&c=zz&shot=3', '/css/store.css', '/js/main.js']) {
    const r = await s.call(url);
    assert.equal(r.status, 200, url);
    assert.doesNotMatch(r.text, /undefined|\[object Object\]|\{\{\w+\}\}/, url);
  }
  assert.equal((await s.call('/products/nope')).status, 404);
  assert.equal((await s.call('/collections/nope')).status, 404);
});

test('the menu holds every men’s category, with dropdowns', async () => {
  const s = await shop();
  const page = (await s.call('/')).text;
  const menu = page.split('<nav class="nav"')[1].split('</nav>')[0];
  const names = [
    'Topwear', 'T-shirts', 'Plain T-shirts', 'Printed T-shirts', 'Active T-shirts', 'Regular Fit T-shirts', 'Oversized T-shirts', 'Polo T-shirts', 'Plus Size T-shirts', 'Full Sleeve T-shirts',
    'Shirts', 'Plain Shirts', 'Satin Shirts', 'Flannel Shirts', 'Oxford Shirts', 'Corduroy Shirts', 'Linen Shirts', 'Polos',
    'Bottomwear', 'Trousers', 'Pyjamas', 'Airy Cotton Trousers', 'Korean Pants', 'Formal Pants', 'Chinos', 'Pinstripe Trousers', 'Jeans', 'Cargo Pants',
    'Combos', 'New Arrivals', 'Winterwear', 'Socks',
  ];
  for (const n of names) assert.ok(menu.includes(`>${n}</a>`), `${n} in the top menu`);
  assert.doesNotMatch(menu, />0</, 'no stray zero where a list is empty');
  const phone = page.split('id="menu"')[1].split('</dialog>')[0];
  for (const n of names) assert.ok(phone.includes(n), `${n} in the phone menu`);
  assert.equal((menu.match(/data-drop/g) || []).length, 2);
  for (const n of ['T-shirts', 'Shirts', 'Polos', 'Bottomwear']) assert.ok(menu.includes(`aria-label="View all ${n}">View All</a>`), `View All for ${n}`);
});

test('a category shows everything inside it', async () => {
  const s = await shop();
  const n = async (h) => (await s.call(`/collections/${h}?part=1`)).data.total;
  assert.equal(await n('t-shirts'), 8);
  assert.equal(await n('shirts'), 6);
  assert.equal(await n('topwear'), 14);
  assert.equal(await n('bottomwear'), 9);
  assert.equal(await n('polos'), await n('polo-t-shirts'));
  assert.equal(await n('combos'), 3);
  assert.equal(await n('winterwear'), 6);
  assert.equal(await n('socks'), 1);
  for (const c of s.db.get('settings').collections) assert.ok((await n(c.handle)) > 0, `${c.handle} is empty`);
  const page = (await s.call('/collections/oxford-shirts')).text;
  assert.match(page, /Home<\/a><\/li><li><a href="\/collections\/topwear">Topwear<\/a><\/li><li><a href="\/collections\/shirts">Shirts/);
  assert.match(page, /aria-current="page">Oxford Shirts/);
});

test('a broken category tree is repaired when saving', async () => {
  const s = await shop();
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const { settings } = (await s.call('/api/admin/data')).data;
  const c = (h) => settings.collections.find((x) => x.handle === h);
  c('topwear').parent = 'plain-shirts';
  c('combos').parent = 'combos';
  c('winterwear').parent = 'missing';
  c('jeans').parent = 'best-sellers';
  settings.collections.push({ handle: '', title: 'Shorts', parent: 'bottomwear', rule: 'category', value: '' });
  const saved = (await s.call('/api/admin/settings', { body: settings })).data.settings.collections;
  const p = (h) => saved.find((x) => x.handle === h).parent;
  assert.deepEqual([p('topwear'), p('combos'), p('winterwear'), p('jeans'), p('shorts'), p('oxford-shirts')], ['', '', '', '', 'bottomwear', 'shirts']);
  assert.match((await s.call('/')).text, /<a href="\/collections\/shorts">Shorts<\/a>/);
});

test('search understands the words men’s shoppers type', async () => {
  const s = await shop();
  const find = async (q) => (await s.call(`/search?part=1&q=${encodeURIComponent(q)}`)).data;
  const tees = await find('t-shirt');
  for (const q of ['tee', 'tees', 't shirt', 'tshirt', 'T-Shirts']) assert.equal((await find(q)).total, tees.total, q);
  assert.doesNotMatch(tees.cards, /Oxford Shirt/);
  assert.doesNotMatch((await find('shirt')).cards, /Plain T-shirt/);
  assert.match((await find('black jeans')).cards, /Jeans 01/);
  assert.match((await find('pants')).cards, /Trousers 01/);
  assert.match((await find('korean trousers')).cards, /Korean Pants 01/);
  assert.match((await find('pajama')).cards, /Pyjamas 01/);
  assert.equal((await find('bottomwear')).total, 9);
});

test('each product opens the right size table', async () => {
  const s = await shop();
  const hoodie = (await s.call('/products/hoodie-01')).text;
  assert.match(hoodie, /data-chart="0"/);
  assert.match(hoodie, /<b>M<\/b><small>38 in/);
  const jeans = (await s.call('/products/jeans-01')).text;
  assert.match(jeans, /data-chart="1"/);
  assert.match(jeans, /<b>32<\/b><span/);
  const pyjamas = (await s.call('/products/pyjamas-01')).text;
  assert.match(pyjamas, /data-chart="1"/);
  assert.match(pyjamas, /<b>M<\/b><small>32 in/);
  const s2 = await shop();
  s2.db.get('settings').sizeGuide.tables = [];
  s2.db.save('settings');
  assert.equal((await s2.call('/products/jeans-01')).status, 200);
});

test('every page is for a men’s shop', async () => {
  const s = await shop();
  for (const url of ['/', '/collections/all', '/products/plain-t-shirt-01', '/pages/about', '/pages/pricing', '/pages/refund-policy', '/pages/terms-and-conditions', '/track']) {
    assert.doesNotMatch((await s.call(url)).text, /saree|lehenga|kurta|\bgown|dupatta|sangeet|\bbust\b|make-up/i, url);
  }
});

test('no link inside the shop is broken', async () => {
  const s = await shop();
  const todo = ['/', '/products/hoodie-01', '/checkout', '/account', '/contact', '/track', '/search?q=zzzz', '/nope'];
  const seen = new Set(todo);
  let checked = 0;
  while (todo.length) {
    const url = todo.shift();
    const page = await s.call(url);
    assert.equal(page.status, url === '/nope' ? 404 : 200, url);
    checked += 1;
    for (const [, href] of page.text.matchAll(/href="(\/[^"#]*)"/g)) {
      const link = href.replace(/&amp;/g, '&');
      if (!seen.has(link)) { seen.add(link); todo.push(link); }
    }
  }
  assert.ok(checked > 60, `only ${checked} links found`);
});

test('policy links sit in the footer of every page and under checkout', async () => {
  const s = await shop();
  const names = { pricing: 'Pricing', 'refund-policy': 'Refund policy', 'privacy-policy': 'Privacy policy', 'terms-and-conditions': 'Terms and conditions', 'shipping-policy': 'Shipping policy' };
  for (const url of ['/', '/products/hoodie-01', '/collections/all', '/cart', '/pages/about']) {
    const foot = (await s.call(url)).text.split('<footer')[1];
    for (const [h, t] of Object.entries(names)) assert.ok(foot.includes(`<a href="/pages/${h}">${t}</a>`), `${t} on ${url}`);
  }
  const checkout = (await s.call('/checkout')).text.split('<footer')[0];
  for (const h of Object.keys(names)) assert.ok(checkout.includes(`href="/pages/${h}" target="_blank"`), `${h} at checkout`);
});

test('the pricing page always shows the real prices and charges', async () => {
  const s = await shop();
  const page = async () => (await s.call('/pages/pricing')).text;
  let text = await page();
  assert.match(text, /T-shirts<\/a><\/th><td>8<\/td><td>₹399 to ₹699/);
  assert.match(text, /Jeans<\/a><\/th><td>1<\/td><td>₹1,499<\/td>/);
  assert.doesNotMatch(text, /Topwear<\/a><\/th>|Polos<\/a><\/th>/);
  assert.match(text, /Standard delivery<\/th><td>4 to 7 days<\/td><td>Free/);
  assert.match(text, /Express delivery<\/th><td>2 to 3 days<\/td><td>₹149/);
  assert.match(text, /Buy 2 or more pieces and 10% comes off/);
  assert.doesNotMatch(text, /\{\{|NaN|Infinity|Test payment/);

  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const { products, settings } = (await s.call('/api/admin/data')).data;
  await s.call('/api/admin/products', { body: { ...products[0], price: 5250, compareAt: null } });
  settings.shipping.standard.fee = 70;
  settings.shipping.standard.freeOver = 1500;
  settings.shipping.express.enabled = false;
  settings.offers.multiBuy.enabled = false;
  settings.contact = { ...settings.contact, legalName: 'Arjun Clothing Works', email: 'help@example.com', phone: '98765 43210', grievanceOfficer: 'A. Rao' };
  settings.returns = { days: 10, refundDays: 4 };
  await s.call('/api/admin/settings', { body: settings });
  text = await page();
  assert.match(text, /₹449 to ₹5,250/);
  assert.match(text, /₹70, free on orders of ₹1,500 or more/);
  assert.doesNotMatch(text, /Express delivery<\/th>|comes off your cart/);
  const refund = (await s.call('/pages/refund-policy')).text;
  assert.match(refund, /within 10 days of delivery/);
  assert.match(refund, /within 4 working days/);
  assert.match(refund, /help@example\.com/);
  assert.match((await s.call('/pages/privacy-policy')).text, /Arjun Clothing Works[\s\S]*Grievance officer<\/dt><dd>A\. Rao/);

  for (const p of products) await s.call(`/api/admin/products/${p.id}/delete`, { body: {} });
  assert.match(await page(), /Prices will show here/);
});

test('editing a policy changes its date, and only its date', async () => {
  const s = await shop();
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const { settings } = (await s.call('/api/admin/data')).data;
  settings.pages.forEach((p) => { p.updated = '2025-01-02'; });
  s.db.set('settings', structuredClone(settings));
  settings.pages[1].body += '\n\nOne more line with <b>marks</b>.';
  settings.pages.push({ handle: '', title: 'Wholesale', group: 'help', body: '## Bulk orders\n- Ask us' });
  const saved = (await s.call('/api/admin/settings', { body: settings })).data.settings;
  assert.equal(saved.pages[0].updated, '2025-01-02');
  assert.notEqual(saved.pages[1].updated, '2025-01-02');
  assert.match((await s.call('/pages/pricing')).text, /Last updated 2 January 2025/);
  assert.match((await s.call('/pages/refund-policy')).text, /One more line with &lt;b&gt;marks/);
  assert.match((await s.call('/')).text, /<a href="\/pages\/wholesale">Wholesale<\/a>/);
});

test('an older shop gains new settings and keeps its own', async () => {
  const s = await shop();
  const old = s.db.get('settings');
  delete old.returns.refundDays;
  old.returns.days = 15;
  s.db.save('settings');
  const again = createApp({ root, dataDir: s.dataDir, env: { PAYMENT_GATEWAY: 'test' } });
  assert.deepEqual(again.db.get('settings').returns, { days: 15, refundDays: 7 });
});

test('prices come from the shop, never from the browser', async () => {
  const s = await shop();
  const q = (await s.call('/api/quote', { body: { items: [{ ...item, price: 1, unit: 1, total: 1 }] } })).data;
  assert.equal(q.subtotal, 149900);
  assert.equal(q.total, 149900);
});

test('buy two saves 10%, and only the better offer is used', async () => {
  const s = await shop();
  const two = (await s.call('/api/quote', { body: { items: [{ ...item, qty: 2 }] } })).data;
  assert.equal(two.discount.amount, 30000);
  assert.equal(two.total, 269800);
  const one = (await s.call('/api/quote', { body: { items: [item], coupon: 'hello10' } })).data;
  assert.equal(one.discount.code, 'HELLO10');
  const both = (await s.call('/api/quote', { body: { items: [{ ...item, qty: 2 }], coupon: 'HELLO10' } })).data;
  assert.equal(both.discount.amount, 30000);
  assert.match(both.couponNote, /already saves/);
  const wrong = (await s.call('/api/quote', { body: { items: [item], coupon: 'FREE' } })).data;
  assert.equal(wrong.discount, null);
  assert.match(wrong.couponError, /isn’t a code/);
});

test('a size must be chosen, and it must be a real one', async () => {
  const s = await shop();
  for (const size of ['', undefined, 'XXXXL']) {
    const r = await s.call('/api/orders', { body: order({ items: [{ ...item, size }], expectedTotal: 149900 }) });
    assert.equal(r.status, 409, `size ${size}`);
  }
  assert.equal(s.db.get('orders').length, 0);
});

test('odd quantities and broken input are handled', async () => {
  const s = await shop();
  for (const qty of [-5, 0, 'abc', null, 1e9, 2.7]) {
    const q = (await s.call('/api/quote', { body: { items: [{ ...item, qty }] } })).data;
    assert.ok(q.count >= 1 && q.count <= 10 && Number.isInteger(q.count), String(qty));
    assert.ok(q.total > 0);
  }
  for (const items of [null, 'x', [null], [5], [{}]]) assert.equal((await s.call('/api/quote', { body: { items } })).data.total, 0);
  assert.equal((await s.call('/api/quote', { body: '{bad', raw: true, headers: { 'Content-Type': 'application/json' } })).status, 400);
});

test('cash on delivery order takes stock once, even on a double click', async () => {
  const s = await shop();
  const before = stock(s.db);
  const same = order({ expectedTotal: 149900 });
  const a = await s.call('/api/orders', { body: same });
  const b = await s.call('/api/orders', { body: same });
  assert.equal(a.status, 200);
  assert.equal(a.data.order.id, b.data.order.id);
  assert.equal(s.db.get('orders').length, 1);
  assert.equal(stock(s.db), before - 1);
  assert.equal(s.db.get('orders')[0].status, 'placed');
  assert.equal(s.db.get('outbox').length, 1);
  const { id, key } = a.data.order;
  assert.equal((await s.call(`/order/${id}?key=${key}`)).status, 200);
  assert.equal((await s.call(`/order/${id}?key=wrong`)).status, 404);
});

test('nobody can buy more than there is', async () => {
  const s = await shop();
  const low = { id: 'p030', color: 'black', size: 'M', qty: 5 };
  const q = (await s.call('/api/quote', { body: { items: [low] } })).data;
  assert.equal(q.lines[0].qty, 2);
  assert.match(q.notices[0], /Only 2 left/);
  const first = await place(s, { items: [{ ...low, qty: 2 }], payment: 'online' });
  assert.equal(first.status, 200);
  const second = await s.call('/api/orders', { body: order({ items: [{ ...low, qty: 1 }], expectedTotal: 169900 }) });
  assert.equal(second.status, 409);
  assert.match(second.data.error, /sold out/);
});

test('checkout refuses bad details and a changed total', async () => {
  const s = await shop();
  const bad = await s.call('/api/orders', { body: order({ customer: { ...customer, email: 'x', phone: '123', pin: '0123', state: 'Narnia', firstName: '' }, expectedTotal: 149900 }) });
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys(bad.data.fields).sort(), ['email', 'firstName', 'phone', 'pin', 'state']);
  const stale = await s.call('/api/orders', { body: order({ expectedTotal: 100 }) });
  assert.equal(stale.status, 409);
  assert.match(stale.data.error, /total changed/);
  assert.equal(s.db.get('orders').length, 0);
});

test('cash on delivery stops at the limit', async () => {
  const s = await shop();
  const r = await place(s, { items: [{ id: 'p014', color: 'black', size: 'M', qty: 3 }], payment: 'cod' });
  assert.equal(r.status, 409);
  assert.match(r.data.error, /Cash on delivery/);
});

test('online payment: declined, then paid, then confirmed again', async () => {
  const s = await shop();
  const before = stock(s.db);
  const r = await place(s, { payment: 'online' });
  const { id, key } = r.data.order;
  const { ref } = r.data.payment;
  const saved = s.db.get('orders')[0];
  assert.equal(saved.status, 'pending_payment');
  assert.equal(stock(s.db), before - 1);
  assert.equal((await s.call(`/api/orders/${id}/confirm`, { body: { key, ref, result: 'fail' } })).status, 402);
  assert.equal((await s.call(`/api/orders/${id}/confirm`, { body: { key, ref: 'made-up', result: 'success' } })).status, 402);
  assert.equal((await s.call(`/api/orders/${id}/confirm`, { body: { key: 'wrong', ref, result: 'success' } })).status, 404);
  assert.equal(s.db.get('orders')[0].payment.status, 'waiting');
  assert.equal((await s.call(`/api/orders/${id}/confirm`, { body: { key, ref, result: 'success' } })).status, 200);
  assert.equal((await s.call(`/api/orders/${id}/confirm`, { body: { key, ref, result: 'success' } })).status, 200);
  assert.equal(s.db.get('orders')[0].status, 'placed');
  assert.equal(s.db.get('orders')[0].payment.status, 'paid');
  assert.equal(s.db.get('outbox').length, 1);
  assert.equal(stock(s.db), before - 1);
});

test('gateways that send the customer away and back again', async () => {
  const s = await shop();
  const a = await place(s, { payment: 'online' });
  const back = `/payment/return/${a.data.order.id}?key=${a.data.order.key}`;
  assert.equal((await s.call(`/payment/return/${a.data.order.id}?key=wrong&ref=${a.data.payment.ref}&result=success`)).status, 404);
  const fail = await s.call(`${back}&ref=${a.data.payment.ref}&result=fail`);
  assert.equal(fail.status, 303);
  assert.equal(s.db.get('orders')[0].payment.status, 'waiting');
  assert.match((await s.call(fail.headers.get('location'))).text, /payment isn’t finished/);
  // Many Indian gateways post a form back from their own website.
  const paid = await s.call(back, { body: `ref=${a.data.payment.ref}&result=success`, raw: true, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://gateway.example' } });
  assert.equal(paid.status, 303);
  assert.equal(s.db.get('orders')[0].payment.status, 'paid');
  assert.match((await s.call(paid.headers.get('location'))).text, /Thank you, Arjun/);
});

test('unpaid orders give their stock back, and a late payment still counts', async () => {
  const s = await shop();
  const before = stock(s.db);
  const r = await place(s, { payment: 'online' });
  s.db.get('orders')[0].holdUntil = new Date(Date.now() - 1000).toISOString();
  s.db.save('orders');
  assert.equal(sweepExpired(s.db), 1);
  assert.equal(stock(s.db), before);
  assert.equal(s.db.get('orders')[0].status, 'expired');
  await s.call(`/api/orders/${r.data.order.id}/confirm`, { body: { key: r.data.order.key, ref: r.data.payment.ref, result: 'success' } });
  assert.equal(s.db.get('orders')[0].status, 'placed');
  assert.equal(stock(s.db), before - 1);
});

test('switching from online to cash keeps one live order and the right stock', async () => {
  const s = await shop();
  const before = stock(s.db);
  const checkoutId = crypto.randomUUID();
  await place(s, { payment: 'online', checkoutId });
  const r = await place(s, { payment: 'cod', checkoutId });
  assert.equal(r.status, 200);
  assert.deepEqual(s.db.get('orders').map((o) => o.status), ['placed', 'expired']);
  assert.equal(stock(s.db), before - 1);
});

test('once-per-customer coupon works once', async () => {
  const s = await shop();
  assert.equal((await place(s, { coupon: 'HELLO10' })).status, 200);
  const again = await place(s, { coupon: 'HELLO10' });
  assert.equal(again.status, 409);
  assert.match(again.data.error, /already used/);
});

test('Razorpay: order request, signature check and webhook', async () => {
  const seen = [];
  const fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      seen.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ id: `order_${seen.length}`, status: 'created' }));
    });
  });
  await new Promise((r) => { fake.listen(0, '127.0.0.1', r); });
  cleanup.push(() => { fake.closeAllConnections(); fake.close(); });
  const s = await shop({ PAYMENT_GATEWAY: 'razorpay', RAZORPAY_KEY_ID: 'key_for_tests', RAZORPAY_KEY_SECRET: 'secret_for_tests', RAZORPAY_WEBHOOK_SECRET: 'hook_for_tests', RAZORPAY_API_BASE: `http://127.0.0.1:${fake.address().port}` });

  const r = await place(s, { payment: 'online' });
  assert.equal(seen[0].url, '/v1/orders');
  assert.equal(seen[0].auth, `Basic ${Buffer.from('key_for_tests:secret_for_tests').toString('base64')}`);
  assert.equal(seen[0].body.amount, 149900);
  assert.equal(seen[0].body.currency, 'INR');
  assert.ok(seen[0].body.receipt.length <= 40);
  assert.equal(r.data.payment.orderId, 'order_1');
  assert.doesNotMatch(r.text, /secret_for_tests/);

  const { id, key } = r.data.order;
  const sign = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');
  const pay = (over) => s.call(`/api/orders/${id}/confirm`, { body: { key, razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: sign('order_1|pay_1', 'secret_for_tests'), ...over } });
  assert.equal((await pay({ razorpay_signature: sign('order_1|pay_1', 'guess') })).status, 402);
  assert.equal((await pay({ razorpay_order_id: 'order_99', razorpay_signature: sign('order_99|pay_1', 'secret_for_tests') })).status, 402);
  assert.equal((await pay({ razorpay_signature: undefined })).status, 402);
  assert.equal((await pay({})).status, 200);
  assert.equal(s.db.get('orders')[0].payment.status, 'paid');

  await place(s, { payment: 'online' });
  const hook = (amount, secret) => {
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_2', order_id: 'order_2', amount, currency: 'INR', status: 'captured' } } } });
    return s.call('/payment/webhook', { body, raw: true, headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': sign(body, secret), Origin: 'https://api.razorpay.com' } });
  };
  assert.equal((await hook(149900, 'wrong')).status, 400);
  assert.equal((await hook(100, 'hook_for_tests')).status, 200);
  assert.equal(s.db.get('orders')[0].payment.status, 'waiting');
  assert.equal((await hook(149900, 'hook_for_tests')).status, 200);
  assert.equal(s.db.get('orders')[0].payment.status, 'paid');
  assert.match((await s.call('/checkout')).headers.get('content-security-policy'), /checkout\.razorpay\.com/);
});

test('a live site never offers pretend payments', async () => {
  const s = await shop({ NODE_ENV: 'production', PAYMENT_GATEWAY: 'test', SITE_URL: 'https://shop.example' });
  assert.equal(s.app.gateway.ready, false);
  assert.doesNotMatch((await s.call('/checkout')).text, /Test payment|value="online"/);
  assert.equal((await place(s, { payment: 'online' })).status, 409);
  const setup = await s.call('/api/admin/setup', { body: { password: 'long enough password' } });
  assert.equal(setup.status, 403);
});

test('admin is locked until signed in', async () => {
  const s = await shop();
  for (const [url, body] of [['/api/admin/data'], ['/api/admin/orders.csv'], ['/api/admin/products', { title: 'x' }], ['/api/admin/settings', {}], ['/api/admin/upload', {}], ['/api/admin/samples/delete', {}], ['/api/admin/orders/TB1001', {}]]) {
    assert.equal((await s.call(url, { body })).status, 401, url);
  }
  assert.equal((await s.call('/api/admin/setup', { body: { password: 'short' } })).status, 422);
  assert.equal((await s.call('/api/admin/setup', { body: { password: 'a good long password' } })).status, 200);
  assert.equal((await s.call('/api/admin/data')).status, 200);
  assert.equal((await s.call('/api/admin/setup', { body: { password: 'someone else tries' } })).status, 409);
  s.forget();
  assert.equal((await s.call('/api/admin/login', { body: { password: 'wrong password' } })).status, 401);
  assert.equal((await s.call('/api/admin/login', { body: { password: 'a good long password' } })).status, 200);
  assert.doesNotMatch(fs.readFileSync(path.join(s.dataDir, 'admin.json'), 'utf8'), /good long password/);
});

test('the owner can add a product with photos, and typed HTML stays text', async () => {
  const s = await shop();
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
  const up = await s.call('/api/admin/upload', { body: jpg, raw: true });
  assert.match(up.data.url, /^\/uploads\/[\w-]+\.jpg$/);
  assert.equal((await s.call(up.data.url)).status, 200);
  assert.equal((await s.call('/api/admin/upload', { body: Buffer.from('<script>alert(1)</script> pretending'), raw: true })).status, 415);

  const empty = await s.call('/api/admin/products', { body: { title: '', price: 0 } });
  assert.deepEqual(Object.keys(empty.data.fields).sort(), ['colors', 'sizes', 'title']);

  const photos = Array(12).fill(up.data.url);
  const made = await s.call('/api/admin/products', { body: {
    title: '<img src=x onerror=alert(1)> Silk set', price: 1234.5, compareAt: 2000, categories: ['jeans', 'not-real'], tags: ['new', 'nope'], sizes: ['S', 'S', 'M'],
    colors: [{ name: 'Wine "red"', hex: '#aa0000', images: [...photos, 'javascript:alert(1)', '/../server.js'], stock: { S: 3, M: -4 } }, { name: 'Sky', hex: 'red;}', images: [], stock: { S: 1 } }],
    details: [{ label: 'Fabric', value: 'Silk' }, { label: '', value: 'x' }], description: 'Soft </script><script>alert(2)</script>',
  } });
  assert.equal(made.status, 200);
  const p = made.data.product;
  assert.equal(p.colors[0].images.length, 12);
  assert.deepEqual(p.colors[0].stock, { S: 3, M: 0 });
  assert.deepEqual([p.categories, p.tags, p.sizes], [['jeans'], ['new'], ['S', 'M']]);
  assert.equal(p.colors[1].hex, '#2f22c9');
  const page = await s.call(`/products/${p.handle}`);
  assert.equal(page.status, 200);
  assert.doesNotMatch(page.text, /<img src=x|<script>alert/);
  assert.match(page.text, /₹1,234\.50/);
  assert.equal((await s.call('/api/quote', { body: { items: [{ id: p.id, color: 'wine-red', size: 'S', qty: 1 }] } })).data.total, 123450);
});

test('a product with no price is shown but can never be bought', async () => {
  const s = await shop();
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const { products } = (await s.call('/api/admin/data')).data;
  const p = products.find((x) => x.id === 'p005');
  const saved = await s.call('/api/admin/products', { body: { ...p, price: '', compareAt: 2000 } });
  assert.equal(saved.data.product.price, 0);
  assert.equal(saved.data.product.compareAt, null);
  const page = (await s.call('/products/hoodie-01')).text;
  assert.match(page, /Price coming soon/);
  assert.match(page, /Not on sale yet/);
  assert.doesNotMatch(page, /data-buy-now|data-add>|"offers"|₹0|Sold out<\/span>\s*<button type="button" class="heart" data-wish="p005"/);
  const q = (await s.call('/api/quote', { body: { items: [item] } })).data;
  assert.equal(q.total, 0);
  assert.match(q.notices[0], /isn’t on sale yet/);
  assert.equal((await s.call('/api/orders', { body: order({ expectedTotal: 0 }) })).status, 409);
  const get = async (u) => (await s.call(u)).data;
  assert.doesNotMatch((await get('/collections/under-999?part=1')).cards, /Hoodie 01/);
  assert.doesNotMatch((await get('/collections/winterwear?part=1&max=9999')).cards, /Hoodie 01/);
  assert.doesNotMatch((await get('/collections/winterwear?part=1&stock=out')).cards, /Hoodie 01/);
  const up = (await get('/collections/winterwear?part=1&sort=price-up')).cards;
  assert.ok(up.lastIndexOf('Hoodie 01') > up.lastIndexOf('Sweater 01'));
  assert.doesNotMatch((await s.call('/pages/pricing')).text, /₹0/);
});

test('the owner can price many products in one go', async () => {
  const s = await shop();
  assert.equal((await s.call('/api/admin/products/many', { body: { ids: ['p001'], price: 1 } })).status, 401);
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const many = (body) => s.call('/api/admin/products/many', { body });
  assert.equal((await many({ ids: ['p001', 'p002'] })).status, 422);
  assert.equal((await many({ ids: [], price: 5 })).status, 422);
  const r = await many({ ids: ['p001', 'p002', 'nope'], price: '799', compareAt: '999', stock: '4' });
  assert.equal(r.data.products.length, 2);
  const [a, b, c] = ['p001', 'p002', 'p003'].map((id) => s.db.get('products').find((p) => p.id === id));
  assert.deepEqual([a.price, b.compareAt, a.colors[0].stock.M, b.colors[1].stock.XL], [799, 999, 4, 4]);
  assert.equal(c.price, 1399);
  await many({ ids: ['p001'], price: 1200 });
  assert.equal(s.db.get('products').find((p) => p.id === 'p001').compareAt, null);
});

test('settings are cleaned and the shop keeps working', async () => {
  const s = await shop();
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const { settings } = (await s.call('/api/admin/data')).data;
  settings.brand.name = 'Trend & Brand';
  settings.menu[0].link = 'javascript:alert(1)';
  settings.social.instagram = 'https://instagram.com/example';
  settings.shipping.standard.fee = 80;
  settings.shipping.standard.freeOver = 2000;
  settings.shipping.cod.fee = 50;
  settings.surprise = 'x';
  const r = await s.call('/api/admin/settings', { body: settings });
  assert.equal(r.status, 200);
  assert.equal(r.data.settings.surprise, undefined);
  assert.ok(!r.data.settings.menu.some((m) => /javascript/i.test(m.link)));
  assert.match((await s.call('/')).text, /Trend &amp; Brand/);
  const q = (await s.call('/api/quote', { body: { items: [item], payment: 'cod' } })).data;
  assert.equal(q.shipping.amount, 8000);
  assert.equal(q.codFee, 5000);
  assert.equal(q.total, 162900);
  assert.equal(q.freeDelivery.left, 50100);
  assert.equal((await s.call('/api/admin/settings', { body: {} })).status, 422);
});

test('order status, tracking, cancelling and the Excel file', async () => {
  const s = await shop();
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  const before = stock(s.db);
  const { id } = (await place(s, { customer: { ...customer, firstName: '=HYPERLINK("x")' } })).data.order;
  const ship = await s.call(`/api/admin/orders/${id}`, { body: { status: 'shipped', tracking: { courier: 'Fast Post', number: 'FP1', url: 'javascript:alert(1)' } } });
  assert.equal(ship.data.order.status, 'shipped');
  assert.equal(ship.data.order.tracking.url, '');
  assert.equal(ship.data.order.key, undefined);
  const track = await s.call('/api/track', { body: { order: id.toLowerCase(), contact: '+91 98765 43210' } });
  assert.match(track.data.markup, /FP1/);
  assert.equal((await s.call('/api/track', { body: { order: id, contact: 'someone@else.com' } })).status, 404);
  assert.match((await s.call('/api/admin/orders.csv')).text, /'=HYPERLINK/);
  await s.call(`/api/admin/orders/${id}`, { body: { status: 'cancelled' } });
  assert.equal(stock(s.db), before);
  assert.equal((await s.call(`/api/admin/orders/${id}`, { body: { status: 'placed' } })).status, 409);
  assert.equal(stock(s.db), before);
});

test('accounts: create, sign in, reset a password', async () => {
  const s = await shop();
  const me = { firstName: 'Arjun', lastName: 'Rao', email: 'Arjun@Example.com', password: 'first password' };
  assert.equal((await s.call('/api/register', { body: me })).status, 200);
  assert.match((await s.call('/account')).text, /Hello, Arjun/);
  await place(s, { saveAddress: true });
  assert.match((await s.call('/account')).text, /TB1001/);
  assert.equal((await s.call('/api/register', { body: me })).status, 422);
  await s.call('/api/logout', { body: {} });
  assert.equal((await s.call('/api/login', { body: { email: me.email, password: 'nope nope nope' } })).status, 401);
  const a = await s.call('/api/forgot', { body: { email: me.email } });
  const b = await s.call('/api/forgot', { body: { email: 'nobody@example.com' } });
  assert.deepEqual(a.data, b.data);
  const mail = s.db.get('outbox').find((e) => /password/.test(e.subject));
  const link = /\/account\/reset\/([\w-]+)/.exec(mail.body)[1];
  assert.equal((await s.call('/api/reset', { body: { token: link, password: 'second password' } })).status, 200);
  assert.equal((await s.call('/api/reset', { body: { token: link, password: 'third password' } })).status, 410);
  s.forget();
  assert.equal((await s.call('/api/login', { body: { email: me.email, password: 'second password' } })).status, 200);
});

test('reviews wait for approval and messages are saved', async () => {
  const s = await shop();
  const r = { productId: 'p005', stars: 5, title: 'Lovely', body: 'Fits well and feels soft.', name: 'Arjun', email: 'arjun@example.com' };
  assert.equal((await s.call('/api/review', { body: { ...r, stars: 9 } })).status, 200);
  assert.equal((await s.call('/api/review', { body: { ...r, stars: 0 } })).status, 422);
  assert.doesNotMatch((await s.call('/products/hoodie-01')).text, /Fits well and feels soft/);
  await s.call('/api/admin/setup', { body: { password: 'a good long password' } });
  await s.call(`/api/admin/reviews/${s.db.get('reviews')[0].id}`, { body: { action: 'approve' } });
  assert.match((await s.call('/products/hoodie-01')).text, /Fits well and feels soft/);
  assert.equal((await s.call('/api/question', { body: { productId: 'p005', name: 'Arjun', email: 'arjun@example.com', message: 'Is it lined?' } })).status, 200);
  assert.equal(s.db.get('messages')[0].product.title, 'Hoodie 01');
});

test('filters, sorting and load more agree with each other', async () => {
  const s = await shop();
  const get = async (q) => (await s.call(`/collections/all?part=1&${q}`)).data;
  const all = await get('');
  assert.equal(all.total, 33);
  assert.equal(all.more, true);
  assert.equal((await get('page=2')).more, true);
  assert.equal((await get('page=3')).more, false);
  assert.equal((await get('stock=out')).total, 1);
  assert.equal((await get('stock=in')).total, 32);
  const cheap = await get('max=999&sort=price-up');
  const prices = [...cheap.cards.matchAll(/<ins>₹([\d,]+)/g)].map((m) => Number(m[1].replace(',', '')));
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  assert.ok(prices.every((p) => p <= 999));
  assert.ok((await get('color=black&size=M')).total > 0);
  assert.equal((await get('min=abc&sort=zzz')).total, 33);
});

test('other websites and path tricks are refused', async () => {
  const s = await shop();
  assert.equal((await s.call('/api/quote', { body: { items: [] }, headers: { Origin: 'https://evil.example' } })).status, 403);
  for (const url of ['/uploads/..%2fadmin.json', '/uploads/%2e%2e/admin.json', '/..%2fserver.js', '/css/..%2f..%2fserver.js', '/data/orders.json', '/server.js', '/.env']) {
    assert.equal((await s.call(url)).status, 404, url);
  }
  assert.equal((await s.call('/%E0%A4%A')).status, 400);
});
