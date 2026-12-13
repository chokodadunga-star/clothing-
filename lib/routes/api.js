import { checkPassword, endAllSessions, endSession, hashPassword, passwordProblem, startSession } from '../auth.js';
import { collectionList, findProduct, inCollection, listProducts, searchProducts } from '../catalog.js';
import { orderEmail, resetEmail, sendEmail } from '../email.js';
import { stateFromPin, STATES, isPin } from '../india.js';
import { createOrder, markPaid, readCustomer } from '../orders.js';
import { buildQuote, deliveryDates } from '../pricing.js';
import { clampInt, HttpError, isEmail, line, phoneIN, sameText, sha256, text, token, uid } from '../util.js';
import { card } from '../views/components.js';
import { quickView, trackResult } from '../views/pages.js';

const MIN = 60_000;

const need = (checks) => {
  const fields = Object.fromEntries(Object.entries(checks).filter(([, v]) => v));
  if (Object.keys(fields).length) throw new HttpError(422, 'Please check the highlighted boxes.', { fields });
};

export function afterPayment(ctx, order) {
  const link = `${ctx.origin}/order/${order.id}?key=${order.key}`;
  sendEmail(ctx, orderEmail(ctx.settings, order, link)).catch((err) => console.error('Order email failed:', err));
}

async function beginPayment(ctx, order) {
  try {
    const made = await ctx.gateway.createPayment({
      order, amount: order.totals.total, settings: ctx.settings,
      urls: { returnTo: `${ctx.origin}/payment/return/${order.id}?key=${order.key}` },
    });
    order.payment.refs.push(made.ref);
    order.payment.gateway = ctx.gateway.id;
    order.holdUntil = new Date(Date.now() + 30 * MIN).toISOString();
    ctx.db.save('orders');
    return made.client;
  } catch (err) {
    console.error(`Payment could not start for ${order.id}:`, err.message);
    throw new HttpError(502, 'The payment page didn’t open. Please try again, or choose cash on delivery.');
  }
}

const orderFor = (ctx, key) => {
  const order = ctx.db.get('orders').find((o) => o.id === ctx.params.id);
  if (!order || !sameText(order.key, key)) throw new HttpError(404, 'We couldn’t find that order.');
  return order;
};

const signIn = (ctx, customer) => {
  const { sid, maxAge } = startSession(ctx.db, 'customer', customer.id);
  ctx.setCookie('tb_account', sid, { maxAge });
};

export const apiRoutes = [
  /* ---------- Cart and checkout ---------- */

  ['POST', '/api/quote', async (ctx) => ctx.reply(buildQuote(ctx.db, await ctx.json()))],

  ['GET', '/api/delivery', (ctx) => {
    const pin = ctx.query.get('pin');
    if (!isPin(pin)) throw new HttpError(422, 'Enter a 6-digit PIN code.');
    const state = STATES.includes(ctx.query.get('state')) ? ctx.query.get('state') : stateFromPin(pin);
    const s = ctx.settings;
    const methods = ['standard', ...(s.shipping.express.enabled ? ['express'] : [])];
    ctx.reply({ state, options: methods.map((m) => ({ id: m, label: s.shipping[m].label, dates: deliveryDates(s, m, state).label })) });
  }],

  ['POST', '/api/orders', async (ctx) => {
    ctx.limit('order', 20, 10 * MIN, 'Too many orders in a short time. Please wait a few minutes.');
    const input = await ctx.json();
    const me = ctx.customer;
    const { order, repeated } = createOrder(ctx.db, input, { customerId: me?.id || null, onlineReady: ctx.gateway.ready });
    if (me && input.saveAddress) {
      const { email, phone, ...address } = order.customer;
      me.address = address;
      me.phone = me.phone || phone;
      ctx.db.save('customers');
    }
    const done = { order: { id: order.id, key: order.key }, payment: null };
    if (order.payment.method === 'cod') {
      if (!repeated) afterPayment(ctx, order);
      return ctx.reply(done);
    }
    if (order.payment.status === 'paid') return ctx.reply(done);
    return ctx.reply({ ...done, payment: await beginPayment(ctx, order) });
  }],

  ['POST', '/api/orders/:id/pay', async (ctx) => {
    ctx.limit('pay', 20, 10 * MIN);
    const order = orderFor(ctx, (await ctx.json()).key);
    if (order.status !== 'pending_payment') throw new HttpError(409, 'This order is no longer waiting for payment.');
    ctx.reply({ order: { id: order.id, key: order.key }, payment: await beginPayment(ctx, order) });
  }],

  ['POST', '/api/orders/:id/confirm', async (ctx) => {
    const { key, ...payload } = await ctx.json();
    const order = orderFor(ctx, key);
    if (order.payment.status !== 'paid') {
      const result = await ctx.gateway.confirmPayment({ order, payload });
      if (!result.paid) throw new HttpError(402, result.reason || 'The payment didn’t go through.');
      if (markPaid(ctx.db, order, { paymentId: result.paymentId, gateway: ctx.gateway.id }).changed) afterPayment(ctx, order);
    }
    ctx.reply({ paid: true });
  }],

  ['POST', '/api/track', async (ctx) => {
    ctx.limit('track', 15, 10 * MIN);
    const input = await ctx.json();
    const id = line(input.order, 20).toUpperCase().replace(/^#/, '');
    const who = line(input.contact, 120).toLowerCase();
    need({ order: !id && 'Enter your order number.', contact: !who && 'Enter the email or mobile number you used.' });
    const order = ctx.db.get('orders').find((o) => o.id === id && (o.customer.email === who || o.customer.phone === phoneIN(who)));
    if (!order) throw new HttpError(404, 'We couldn’t find an order with those details. Check both boxes and try again.');
    ctx.reply({ markup: trackResult(order) });
  }],

  /* ---------- Browsing ---------- */

  ['GET', '/api/quick/:handle', (ctx) => {
    const p = findProduct(ctx.db, ctx.params.handle);
    if (!p) throw new HttpError(404, 'That piece is no longer in the shop.');
    ctx.reply({ markup: quickView(ctx, p) });
  }],

  ['GET', '/api/cards', (ctx) => {
    const ids = (ctx.query.get('ids') || '').split(',').slice(0, 60);
    const all = new Map(listProducts(ctx.db).map((p) => [p.id, p]));
    const found = ids.map((id) => all.get(id)).filter(Boolean);
    ctx.reply({ ids: found.map((p) => p.id), markup: found.map((p) => card(p).s).join('') });
  }],

  ['GET', '/api/search', (ctx) => {
    const q = line(ctx.query.get('q'), 80);
    const found = searchProducts(ctx.db, q);
    const all = listProducts(ctx.db);
    const word = q.toLowerCase();
    ctx.reply({
      total: found.length,
      products: found.slice(0, 6).map((p) => ({ title: p.title, url: p.url, price: p.price, compareAt: p.compareAt, image: p.colors[0].images[0].src, inStock: p.inStock, soon: p.soon })),
      collections: collectionList(ctx.db)
        .filter((c) => word.length > 1 && !c.twin && c.title.toLowerCase().includes(word) && all.some((p) => inCollection(p, c)))
        .slice(0, 5).map((c) => ({ title: c.title, url: c.url })),
    });
  }],

  /* ---------- Messages from shoppers ---------- */

  ['POST', '/api/contact', (ctx) => saveMessage(ctx, 'contact')],
  ['POST', '/api/question', (ctx) => saveMessage(ctx, 'question')],

  ['POST', '/api/subscribe', async (ctx) => {
    ctx.limit('subscribe', 10, 10 * MIN);
    const email = line((await ctx.json()).email, 120).toLowerCase();
    need({ email: !isEmail(email) && 'Enter an email address like name@example.com.' });
    const list = ctx.db.get('subscribers');
    if (!list.some((s) => s.email === email)) {
      list.unshift({ email, at: new Date().toISOString() });
      ctx.db.save('subscribers');
    }
    const code = ctx.settings.offers.newsletterCoupon;
    const coupon = ctx.settings.offers.coupons.find((c) => c.active && c.code === code);
    ctx.reply({ message: coupon ? `You’re on the list. Use code ${code} at checkout.` : 'You’re on the list. We’ll write when new styles arrive.', code: coupon ? code : '' });
  }],

  ['POST', '/api/review', async (ctx) => {
    ctx.limit('review', 6, 60 * MIN);
    const input = await ctx.json();
    const product = ctx.db.get('products').find((p) => p.id === input.productId);
    if (!product) throw new HttpError(404, 'That piece is no longer in the shop.');
    const r = { stars: clampInt(input.stars, 0, 5, 0), title: line(input.title, 80), body: text(input.body, 1500), name: line(input.name, 60), email: line(input.email, 120).toLowerCase() };
    need({
      stars: r.stars < 1 && 'Choose a star rating.', title: !r.title && 'Write a short headline.', body: r.body.length < 10 && 'Write at least a sentence.',
      name: !r.name && 'Enter the name to show.', email: !isEmail(r.email) && 'Enter an email address like name@example.com.',
    });
    const verified = ctx.db.get('orders').some((o) => o.customer.email === r.email && o.status === 'delivered' && o.items.some((i) => i.productId === product.id));
    const wait = ctx.settings.reviews.needApproval;
    ctx.db.get('reviews').unshift({ id: uid('r_'), productId: product.id, ...r, verified, status: wait ? 'waiting' : 'approved', at: new Date().toISOString() });
    ctx.db.save('reviews');
    ctx.reply({ message: wait ? 'Thank you. Your review will show once we’ve read it.' : 'Thank you. Your review is live.' });
  }],

  /* ---------- Accounts ---------- */

  ['POST', '/api/register', async (ctx) => {
    ctx.limit('register', 10, 60 * MIN);
    const input = await ctx.json();
    const c = { firstName: line(input.firstName, 50), lastName: line(input.lastName, 50), email: line(input.email, 120).toLowerCase() };
    const customers = ctx.db.get('customers');
    need({
      firstName: !c.firstName && 'Enter your first name.', lastName: !c.lastName && 'Enter your last name.',
      email: !isEmail(c.email) ? 'Enter an email address like name@example.com.' : customers.some((x) => x.email === c.email) && 'This email already has an account. Sign in instead.',
      password: passwordProblem(input.password),
    });
    const customer = { id: uid('c_'), ...c, phone: '', address: null, password: await hashPassword(input.password), createdAt: new Date().toISOString() };
    customers.push(customer);
    ctx.db.save('customers');
    signIn(ctx, customer);
    ctx.reply({ ok: true });
  }],

  ['POST', '/api/login', async (ctx) => {
    ctx.limit('login', 10, 10 * MIN);
    const input = await ctx.json();
    const customer = ctx.db.get('customers').find((c) => c.email === line(input.email, 120).toLowerCase());
    if (!(await checkPassword(input.password, customer?.password))) throw new HttpError(401, 'That email and password don’t match.');
    signIn(ctx, customer);
    ctx.reply({ ok: true });
  }],

  ['POST', '/api/logout', (ctx) => {
    endSession(ctx.db, ctx.cookie('tb_account'));
    ctx.setCookie('tb_account', '');
    ctx.reply({ ok: true });
  }],

  ['POST', '/api/forgot', async (ctx) => {
    ctx.limit('forgot', 5, 60 * MIN);
    const email = line((await ctx.json()).email, 120).toLowerCase();
    need({ email: !isEmail(email) && 'Enter an email address like name@example.com.' });
    // Never promise an email the live shop can't send.
    if (ctx.isProd && !(ctx.env.RESEND_API_KEY && ctx.env.EMAIL_FROM)) throw new HttpError(503, 'We can’t send password emails yet. Please contact us and we’ll help you sign in.');
    const customer = ctx.db.get('customers').find((c) => c.email === email);
    if (customer) {
      const t = token();
      const resets = ctx.db.get('resets');
      for (const [k, r] of Object.entries(resets)) if (r.expires < Date.now() || r.id === customer.id) delete resets[k];
      resets[sha256(t)] = { id: customer.id, expires: Date.now() + 60 * MIN };
      ctx.db.save('resets');
      await sendEmail(ctx, resetEmail(ctx.settings, email, `${ctx.origin}/account/reset/${t}`));
    }
    ctx.reply({ message: 'If that email has an account, a link is on its way.' });
  }],

  ['POST', '/api/reset', async (ctx) => {
    ctx.limit('reset', 10, 60 * MIN);
    const input = await ctx.json();
    need({ password: passwordProblem(input.password) });
    const resets = ctx.db.get('resets');
    const slot = sha256(String(input.token || ''));
    const hit = resets[slot];
    const customer = hit && hit.expires > Date.now() && ctx.db.get('customers').find((c) => c.id === hit.id);
    if (!customer) throw new HttpError(410, 'This link has expired. Ask for a new one.');
    delete resets[slot];
    ctx.db.save('resets');
    customer.password = await hashPassword(input.password);
    ctx.db.save('customers');
    endAllSessions(ctx.db, 'customer', customer.id);
    signIn(ctx, customer);
    ctx.reply({ ok: true });
  }],

  ['POST', '/api/profile', async (ctx) => {
    const me = ctx.customer;
    if (!me) throw new HttpError(401, 'Please sign in again.');
    const input = await ctx.json();
    const wantsAddress = ['address1', 'address2', 'city', 'state', 'pin'].some((k) => line(input[k]));
    const { customer, errors } = readCustomer({ ...input, email: me.email });
    const checks = { firstName: errors.firstName, lastName: errors.lastName, phone: line(input.phone) && errors.phone };
    if (wantsAddress) Object.assign(checks, { address1: errors.address1, city: errors.city, state: errors.state, pin: errors.pin });
    need(checks);
    const { email, phone, ...address } = customer;
    Object.assign(me, { firstName: customer.firstName, lastName: customer.lastName, phone, address: wantsAddress ? address : null });
    ctx.db.save('customers');
    ctx.reply({ message: 'Saved.' });
  }],
];

async function saveMessage(ctx, kind) {
  ctx.limit('message', 8, 60 * MIN);
  const input = await ctx.json();
  const m = { name: line(input.name, 80), email: line(input.email, 120).toLowerCase(), phone: line(input.phone, 20), message: text(input.message, 1500) };
  need({
    name: !m.name && 'Enter your name.', email: !isEmail(m.email) && 'Enter an email address like name@example.com.',
    phone: m.phone && !phoneIN(m.phone) && 'Enter a 10-digit Indian mobile number.', message: m.message.length < 3 && 'Write your message.',
  });
  const product = kind === 'question' ? ctx.db.get('products').find((p) => p.id === input.productId) : null;
  ctx.db.get('messages').unshift({ id: uid('m_'), kind, ...m, product: product ? { id: product.id, title: product.title } : null, read: false, at: new Date().toISOString() });
  ctx.db.save('messages');
  ctx.reply({ message: 'Thank you. We’ve got your message and will reply soon.' });
}
