import { buildQuote, deliveryDates } from './pricing.js';
import { HttpError, isEmail, line, phoneIN, slugify, text, token } from './util.js';
import { STATES, isPin } from './india.js';

export const STATUS = {
  pending_payment: 'Waiting for payment',
  placed: 'Order placed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  expired: 'Payment not completed',
};

/** How long stock is held for someone who is in the middle of paying. */
const HOLD_MS = 30 * 60 * 1000;

const now = () => new Date().toISOString();
const log = (order, status, note = '') => order.timeline.push({ at: now(), status, note });

/* ---------- Stock ---------- */

function moveStock(db, items, direction) {
  const products = db.get('products');
  const short = [];
  for (const it of items) {
    const color = products.find((p) => p.id === it.productId)?.colors.find((c) => slugify(c.name) === it.color);
    if (!color) { short.push(it); continue; }
    const have = Number(color.stock?.[it.size]) || 0;
    if (direction < 0 && have < it.qty) short.push(it);
    color.stock = { ...color.stock, [it.size]: Math.max(0, have + direction * it.qty) };
  }
  db.save('products');
  return short;
}

const releaseStock = (db, order) => {
  if (!order.stockHeld) return;
  moveStock(db, order.items, 1);
  order.stockHeld = false;
};

/* ---------- Creating an order ---------- */

export function readCustomer(input = {}) {
  const errors = {};
  const c = {
    email: String(input.email ?? '').trim().toLowerCase(),
    phone: phoneIN(input.phone),
    firstName: line(input.firstName, 50),
    lastName: line(input.lastName, 50),
    address1: line(input.address1, 140),
    address2: line(input.address2, 140),
    city: line(input.city, 60),
    state: STATES.includes(input.state) ? input.state : '',
    pin: String(input.pin ?? '').replace(/\s/g, ''),
  };
  if (!isEmail(c.email)) errors.email = 'Enter an email address like name@example.com.';
  if (!c.phone) errors.phone = 'Enter a 10-digit Indian mobile number.';
  if (!c.firstName) errors.firstName = 'Enter your first name.';
  if (!c.lastName) errors.lastName = 'Enter your last name.';
  if (c.address1.length < 5) errors.address1 = 'Enter your house number and street.';
  if (c.city.length < 2) errors.city = 'Enter your city or town.';
  if (!c.state) errors.state = 'Choose your state.';
  if (!isPin(c.pin)) errors.pin = 'Enter a 6-digit PIN code.';
  return { customer: c, errors };
}

export function createOrder(db, input, { customerId = null, onlineReady }) {
  const orders = db.get('orders');
  const checkoutId = /^[\w-]{16,64}$/.test(String(input.checkoutId)) ? input.checkoutId : null;
  const payment = input.payment === 'cod' ? 'cod' : 'online';

  // A double click or a retry must never make a second order.
  const before = checkoutId && orders.find((o) => o.checkoutId === checkoutId && !['expired', 'cancelled'].includes(o.status));
  if (before && before.status !== 'pending_payment') return { order: before, repeated: true };
  if (before) {
    releaseStock(db, before);
    before.status = 'expired';
    log(before, 'expired', 'Customer went back and changed the order');
  }

  const { customer, errors } = readCustomer(input.customer);
  if (Object.keys(errors).length) throw new HttpError(422, 'Please check the highlighted boxes.', { fields: errors });

  const quote = buildQuote(db, { ...input, payment, email: customer.email, phone: customer.phone, state: customer.state });
  if (quote.dropped.length || quote.lines.some((l) => l.soldOut)) throw new HttpError(409, 'Something in your cart has just sold out. Please check it and try again.', { quote });
  if (!quote.count) throw new HttpError(409, 'Your cart is empty.', { quote });
  if (quote.couponError) throw new HttpError(409, quote.couponError, { quote });
  if (payment === 'cod' && !quote.cod.allowed) throw new HttpError(409, 'Cash on delivery isn’t available for this order. Please pay online.', { quote });
  if (payment === 'online' && !onlineReady) throw new HttpError(409, 'Online payment isn’t available right now.', { quote });
  if (Number(input.expectedTotal) !== quote.total) {
    throw new HttpError(409, 'The total changed while you were checking out. Please look at the new total and confirm again.', { quote });
  }

  const meta = db.get('meta');
  const number = (meta.lastOrder || 1000) + 1;
  meta.lastOrder = number;
  db.save('meta');

  const items = quote.lines.map(({ productId, url, title, color, colorName, size, qty, unit, total, image }) => ({
    productId, url, title, color, colorName, size, qty, unit, total, image,
  }));
  const order = {
    id: `TB${number}`,
    key: token(),
    checkoutId,
    customerId,
    createdAt: now(),
    status: payment === 'cod' ? 'placed' : 'pending_payment',
    customer,
    note: text(input.note, 500),
    items,
    totals: {
      subtotal: quote.subtotal,
      discount: quote.discount,
      shipping: { id: quote.shipping.selected, label: quote.shipping.label, amount: quote.shipping.amount },
      codFee: quote.codFee,
      total: quote.total,
    },
    delivery: deliveryDates(db.get('settings'), quote.shipping.selected, customer.state),
    payment: { method: payment, status: payment === 'cod' ? 'due' : 'waiting', gateway: '', refs: [], paymentId: '' },
    tracking: { courier: '', number: '', url: '' },
    stockHeld: true,
    holdUntil: payment === 'cod' ? null : new Date(Date.now() + HOLD_MS).toISOString(),
    timeline: [],
  };
  log(order, order.status);
  moveStock(db, items, -1);
  orders.unshift(order);
  db.save('orders');
  return { order, repeated: false };
}

/* ---------- After payment ---------- */

export function markPaid(db, order, { paymentId = '', gateway = '' }) {
  if (order.payment.status === 'paid') return { changed: false };
  order.payment.status = 'paid';
  order.payment.paymentId = String(paymentId).slice(0, 80);
  if (gateway) order.payment.gateway = gateway;
  order.payment.paidAt = now();
  if (!order.stockHeld) {
    // The money arrived after the hold ran out. Take the stock again and flag anything now missing.
    const short = moveStock(db, order.items, -1);
    order.stockHeld = true;
    if (short.length) order.alert = `Paid late and now short of: ${short.map((i) => `${i.title} ${i.colorName} ${i.size}`).join(', ')}`;
  }
  if (['pending_payment', 'expired'].includes(order.status)) {
    order.status = 'placed';
    log(order, 'placed', 'Payment received');
  }
  order.holdUntil = null;
  db.save('orders');
  return { changed: true };
}

export function sweepExpired(db) {
  const orders = db.get('orders');
  const late = orders.filter((o) => o.status === 'pending_payment' && o.holdUntil && new Date(o.holdUntil) < new Date());
  for (const o of late) {
    releaseStock(db, o);
    o.status = 'expired';
    log(o, 'expired', 'Payment was not completed in time');
  }
  if (late.length) db.save('orders');
  return late.length;
}

/* ---------- Shop owner actions ---------- */

export function updateOrder(db, id, change) {
  const order = db.get('orders').find((o) => o.id === id);
  if (!order) throw new HttpError(404, 'That order was not found.');
  if (change.tracking) {
    order.tracking = {
      courier: line(change.tracking.courier, 60),
      number: line(change.tracking.number, 60),
      url: /^https?:\/\//i.test(change.tracking.url || '') ? line(change.tracking.url, 300) : '',
    };
  }
  if (change.status && change.status !== order.status) {
    const allowed = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];
    if (!allowed.includes(change.status)) throw new HttpError(422, 'That status can’t be set by hand.');
    if (order.status === 'cancelled') throw new HttpError(409, 'A cancelled order can’t be reopened. Ask the customer to order again.');
    if (['pending_payment', 'expired'].includes(order.status) && change.status !== 'cancelled') {
      throw new HttpError(409, 'This order hasn’t been paid for yet.');
    }
    if (change.status === 'cancelled') releaseStock(db, order);
    if (change.status === 'delivered' && order.payment.method === 'cod') order.payment.status = 'collected';
    order.status = change.status;
    log(order, change.status, line(change.note, 200));
  }
  db.save('orders');
  return order;
}

/** What a customer may see about their own order. */
export const publicOrder = (o) => ({
  id: o.id,
  createdAt: o.createdAt,
  status: o.status,
  statusLabel: STATUS[o.status],
  items: o.items,
  totals: o.totals,
  payment: { method: o.payment.method, status: o.payment.status },
  tracking: o.tracking,
  delivery: o.delivery,
  timeline: o.timeline.map(({ at, status }) => ({ at, status, label: STATUS[status] })),
});
