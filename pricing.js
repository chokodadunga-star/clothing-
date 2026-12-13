import { listProducts } from './catalog.js';
import { clampInt, dateIN, isEmail, phoneIN, rupees, toPaise } from './util.js';
import { REMOTE, STATES } from './india.js';

export const MAX_PER_LINE = 10;
const MAX_LINES = 40;

export function deliveryDates(settings, method, state) {
  const m = settings.shipping[method] || settings.shipping.standard;
  const extra = REMOTE.has(state) ? Number(settings.shipping.remoteExtraDays) || 0 : 0;
  const day = (n) => new Date(Date.now() + (Number(n) + extra) * 864e5);
  const from = day(m.minDays);
  const to = day(m.maxDays);
  return { from: from.toISOString(), to: to.toISOString(), label: `${dateIN(from)} to ${dateIN(to)}` };
}

function shippingOptions(settings, afterDiscount, state) {
  const { standard, express } = settings.shipping;
  const free = !Number(standard.fee) || (Number(standard.freeOver) > 0 && afterDiscount >= toPaise(standard.freeOver));
  const options = [
    { id: 'standard', label: standard.label, amount: free ? 0 : toPaise(standard.fee), dates: deliveryDates(settings, 'standard', state).label },
  ];
  if (express.enabled) {
    options.push({ id: 'express', label: express.label, amount: toPaise(express.fee), dates: deliveryDates(settings, 'express', state).label });
  }
  return options;
}

function checkCoupon(db, code, subtotal, customer) {
  const wanted = String(code || '').trim().toUpperCase();
  if (!wanted) return { coupon: null, error: '' };
  const coupon = db.get('settings').offers.coupons.find((c) => c.active && String(c.code).toUpperCase() === wanted);
  if (!coupon) return { coupon: null, error: `“${wanted.slice(0, 24)}” isn’t a code we know. Check the spelling.` };
  if (coupon.expires && new Date(`${coupon.expires}T23:59:59+05:30`) < new Date()) {
    return { coupon: null, error: `${wanted} has expired.` };
  }
  if (Number(coupon.minSpend) > 0 && subtotal < toPaise(coupon.minSpend)) {
    return { coupon: null, error: `${wanted} works on orders of ${rupees(toPaise(coupon.minSpend))} or more.` };
  }
  if (coupon.oncePerCustomer && (customer.email || customer.phone)) {
    const used = db.get('orders').some(
      (o) =>
        !['cancelled', 'expired'].includes(o.status) &&
        o.totals.discount?.code === wanted &&
        (o.customer.email === customer.email || o.customer.phone === customer.phone),
    );
    if (used) return { coupon: null, error: `You have already used ${wanted}.` };
  }
  return { coupon: { ...coupon, code: wanted }, error: '' };
}

const nearestRupee = (paise) => Math.round(paise / 100) * 100;

/**
 * The only place a price is ever worked out. The browser sends product, colour, size and quantity;
 * every rupee is calculated here, so nobody can edit a price from their browser.
 */
export function buildQuote(db, input = {}) {
  const settings = db.get('settings');
  const products = new Map(listProducts(db).map((p) => [p.id, p]));
  const state = STATES.includes(input.state) ? input.state : '';
  const email = isEmail(input.email) ? String(input.email).toLowerCase() : '';
  const phone = phoneIN(input.phone);

  const wanted = new Map();
  for (const it of Array.isArray(input.items) ? input.items.slice(0, MAX_LINES) : []) {
    if (!it || typeof it !== 'object') continue;
    const key = `${it.id}|${it.color}|${it.size}`;
    const prev = wanted.get(key);
    const qty = clampInt(it.qty, 1, MAX_PER_LINE, 1);
    wanted.set(key, { id: it.id, color: it.color, size: it.size, qty: Math.min(MAX_PER_LINE, qty + (prev?.qty || 0)) });
  }

  const lines = [];
  const notices = [];
  const dropped = [];

  for (const [key, it] of wanted) {
    const p = products.get(it.id);
    const color = p?.colors.find((c) => c.slug === it.color);
    if (!p || p.soon || !color || !p.sizes.includes(it.size)) {
      dropped.push(key);
      if (p?.soon) { notices.push(`${p.title} isn’t on sale yet, so we took it out.`); continue; }
      notices.push(p ? `${p.title} is no longer sold in that colour or size, so we took it out.` : 'One item is no longer in the shop, so we took it out.');
      continue;
    }
    const stock = color.stock[it.size];
    const soldOut = stock < 1;
    const qty = soldOut ? it.qty : Math.min(it.qty, stock);
    if (!soldOut && qty < it.qty) notices.push(`Only ${stock} left of ${p.title} in ${color.name}, ${it.size}. We changed the quantity.`);
    lines.push({
      key,
      productId: p.id,
      url: `${p.url}?color=${color.slug}`,
      title: p.title,
      color: color.slug,
      colorName: color.name,
      size: it.size,
      qty,
      max: Math.min(MAX_PER_LINE, Math.max(stock, 0)),
      soldOut,
      unit: p.price,
      compareAt: p.compareAt,
      total: soldOut ? 0 : p.price * qty,
      image: color.images[0]?.src || '',
    });
  }

  const buyable = lines.filter((l) => !l.soldOut);
  const count = buyable.reduce((n, l) => n + l.qty, 0);
  const subtotal = buyable.reduce((n, l) => n + l.total, 0);

  /* One offer per order: whichever saves the customer more. */
  const { multiBuy } = settings.offers;
  const { coupon, error: couponError } = checkCoupon(db, input.coupon, subtotal, { email, phone });
  const candidates = [];
  if (multiBuy.enabled && count >= Number(multiBuy.minItems)) {
    candidates.push({ code: '', label: `Buy ${multiBuy.minItems} offer, ${multiBuy.percent}% off`, amount: nearestRupee((subtotal * Number(multiBuy.percent)) / 100) });
  }
  if (coupon) {
    const amount = Number(coupon.percent) > 0 ? nearestRupee((subtotal * Number(coupon.percent)) / 100) : toPaise(coupon.flat);
    candidates.push({ code: coupon.code, label: `Code ${coupon.code}`, amount });
  }
  const discount = candidates.reduce((best, c) => (c.amount > (best?.amount || 0) ? c : best), null);
  if (discount) discount.amount = Math.min(discount.amount, subtotal);
  const couponNote = coupon && discount && discount.code !== coupon.code ? `Your buy ${multiBuy.minItems} offer already saves you the same or more, so we kept that one.` : '';
  const afterDiscount = subtotal - (discount?.amount || 0);

  const options = shippingOptions(settings, afterDiscount, state);
  const shipping = options.find((o) => o.id === input.shipping) || options[0];
  const { cod } = settings.shipping;
  const codLimit = toPaise(cod.maxOrder);
  const codAllowed = Boolean(cod.enabled) && (!codLimit || afterDiscount + shipping.amount <= codLimit);
  const codFee = input.payment === 'cod' && codAllowed && count ? toPaise(cod.fee) : 0;
  const { standard } = settings.shipping;
  const freeTarget = Number(standard.fee) > 0 ? toPaise(standard.freeOver) : 0;

  return {
    lines,
    dropped,
    notices,
    count,
    subtotal,
    saved: buyable.reduce((n, l) => n + (l.compareAt ? (l.compareAt - l.unit) * l.qty : 0), 0),
    discount,
    coupon: coupon?.code || '',
    couponError,
    couponNote,
    nudge:
      multiBuy.enabled && count > 0 && count < Number(multiBuy.minItems)
        ? `Add ${Number(multiBuy.minItems) - count} more and get ${multiBuy.percent}% off everything.`
        : '',
    freeDelivery: freeTarget ? { target: freeTarget, left: Math.max(0, freeTarget - afterDiscount) } : null,
    shipping: { options, selected: shipping.id, label: shipping.label, amount: count ? shipping.amount : 0, dates: shipping.dates },
    cod: { allowed: codAllowed, enabled: Boolean(cod.enabled), fee: toPaise(cod.fee), limit: codLimit },
    codFee,
    total: count ? afterDiscount + shipping.amount + codFee : 0,
    ready: count > 0 && lines.every((l) => !l.soldOut),
  };
}
