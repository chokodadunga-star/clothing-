import { $, $$, api, busy, esc, later, openDialog, pageData, rupees, showErrors, store } from './core.js';
import { cart, totalsMarkup } from './cart.js';

/* ---------- Talking to the payment gateway ---------- */

const loadScript = (src) => new Promise((done, fail) => {
  if (document.querySelector(`script[src="${src}"]`)) { done(); return; }
  const s = Object.assign(document.createElement('script'), { src, onload: done, onerror: () => { s.remove(); fail(new Error('The payment window didn’t load. Check your internet and try again.')); } });
  document.head.append(s);
});

/** Opens the payment and resolves with { paid, payload } or { paid: false, reason }. */
async function openPayment(p) {
  if (p.type === 'redirect') { location.href = p.url; return new Promise(() => {}); }

  if (p.type === 'form') {
    const f = Object.assign(document.createElement('form'), { method: 'POST', action: p.action });
    for (const [name, value] of Object.entries(p.fields)) f.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
    document.body.append(f);
    f.submit();
    return new Promise(() => {});
  }

  if (p.type === 'razorpay') {
    await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    return new Promise((done) => {
      let reason = 'You closed the payment window. Nothing was charged.';
      const rzp = new window.Razorpay({
        key: p.key, amount: p.amount, currency: p.currency, name: p.name, description: p.description, order_id: p.orderId,
        prefill: p.prefill, theme: { color: '#2f22c9' },
        handler: (payload) => done({ paid: true, payload }),
        modal: { ondismiss: () => done({ paid: false, reason }) },
      });
      rzp.on('payment.failed', (r) => { reason = r.error?.description || 'The payment didn’t go through.'; });
      rzp.open();
    });
  }

  if (p.type === 'test') {
    const box = openDialog('test-pay');
    $('[data-test-amount]', box).textContent = rupees(p.amount);
    return new Promise((done) => {
      const finish = (result) => {
        box.close();
        if (result === 'success' || result === 'fail') done({ paid: true, payload: { ref: p.ref, result } });
        else done({ paid: false, reason: 'You closed the payment window. Nothing was charged.' });
      };
      $$('[data-test]', box).forEach((b) => { b.onclick = () => finish(b.dataset.test); });
      box.oncancel = (e) => { e.preventDefault(); finish('cancel'); };
    });
  }
  throw new Error('This payment method isn’t set up yet.');
}

/** Runs the payment, has the server check it, then shows the order. */
export async function payFor(order, payment) {
  const result = await openPayment(payment);
  if (!result.paid) throw new Error(result.reason);
  try {
    await api(`/api/orders/${order.id}/confirm`, { key: order.key, ...result.payload });
  } catch (err) {
    // Money may already have moved, so show the order page instead of inviting a second payment.
    if (!err.offline && err.status !== 500) throw err;
  }
  location.href = `/order/${order.id}?key=${order.key}&new=1`;
  return new Promise(() => {});
}

/* ---------- Checkout page ---------- */

export function initCheckout() {
  const root = $('[data-checkout-page]');
  const form = $('[data-checkout-form]', root);
  const { buttons } = pageData('checkout-data');
  const alertBox = $('[data-checkout-error]', root);
  const place = $('[data-place]', form);
  const one = (new URLSearchParams(location.search).get('buy') || '').split('|');
  const single = one.length === 4 ? [{ id: one[0], color: one[1], size: one[2], qty: Number(one[3]) || 1 }] : null;
  const items = () => single || cart.items();

  let shipping = 'standard';
  let quote = null;
  let turn = 0;
  // Stays the same through retries, so pressing the button twice can't make two orders.
  const checkoutId = crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

  const method = () => form.elements.payment?.value || '';
  const say = (message) => {
    alertBox.textContent = message || '';
    alertBox.hidden = !message;
    if (message) alertBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const details = () => {
    const f = form.elements;
    return Object.fromEntries(['email', 'phone', 'firstName', 'lastName', 'address1', 'address2', 'pin', 'city', 'state'].map((k) => [k, f[k].value]));
  };
  const request = () => {
    const c = details();
    return { items: items(), coupon: store.get('coupon', ''), shipping, payment: method(), email: c.email, phone: c.phone, state: c.state };
  };

  const paint = (q) => {
    quote = q;
    const empty = !q.lines.length;
    $('.checkout__grid', root).hidden = empty;
    $('[data-checkout-empty]', root).hidden = !empty;
    if (empty) return;
    shipping = q.shipping.selected;
    $('[data-summary-total]', root).textContent = rupees(q.total);
    $('[data-summary-lines]', root).innerHTML = q.notices.map((n) => `<p class="notice">${esc(n)}</p>`).join('') + q.lines.map((l) => `<div class="mini"><img src="${esc(l.image)}" alt="" width="58" height="77"><div><b>${esc(l.title)}</b><span>${esc(l.colorName)}, ${esc(l.size)}, quantity ${l.qty}</span>${l.soldOut ? '<span class="line__out">Sold out</span>' : ''}</div><b>${l.soldOut ? '' : rupees(l.total)}</b></div>`).join('');
    $('[data-summary-totals]', root).innerHTML = (q.couponNote ? `<p class="nudge">${esc(q.couponNote)}</p>` : '') + (q.coupon ? `<p class="coupon-on"><span>Code <b>${esc(q.coupon)}</b> added</span><button type="button" class="link" data-coupon-off>Remove</button></p>` : '') + totalsMarkup(q);
    $('[data-coupon-form]', root).hidden = Boolean(q.coupon);
    const ways = $('[data-shipping-ways]', form);
    const hadFocus = ways.contains(document.activeElement);
    ways.innerHTML = q.shipping.options.map((o) => `<label class="way"><input type="radio" name="shipping" value="${o.id}" ${o.id === shipping ? 'checked' : ''}><span><b>${esc(o.label)}</b><small>Arrives ${esc(o.dates)}</small></span><em>${o.amount ? rupees(o.amount) : 'Free'}</em></label>`).join('');
    if (hadFocus) $('input:checked', ways)?.focus();

    const cod = $('input[value="cod"]', form);
    if (cod) {
      cod.disabled = !q.cod.allowed;
      $('[data-cod-note]', form).textContent = q.cod.allowed ? (q.cod.fee ? `${rupees(q.cod.fee)} handling charge` : 'Pay the courier when it arrives') : `Only on orders up to ${rupees(q.cod.limit)}`;
      if (!q.cod.allowed && cod.checked) {
        cod.checked = false;
        const online = $('input[value="online"]', form);
        if (online) { online.checked = true; refresh(); return; }
      }
    }
    const label = method() === 'cod' ? buttons.cod : buttons.online;
    $('[data-place-label]', form).textContent = method() ? `${label} ${rupees(q.total)}` : 'Choose how to pay';
    place.disabled = !q.ready || !method();
  };

  const refresh = async () => {
    const mine = ++turn;
    try {
      const q = await api('/api/quote', request());
      if (mine !== turn) return;
      const err = $('[data-coupon-error]', root);
      err.textContent = q.couponError;
      err.hidden = !q.couponError;
      if (q.couponError) store.set('coupon', '');
      paint(q);
    } catch (err) { if (mine === turn) say(err.message); }
  };
  const soon = later(refresh, 300);

  /* PIN code fills in the state, unless the shopper already picked one. */
  let guessed = '';
  form.elements.pin.addEventListener('input', async (e) => {
    const pin = e.target.value.replace(/\D/g, '');
    e.target.value = pin;
    if (pin.length !== 6) return;
    try {
      const { state } = await api(`/api/delivery?pin=${pin}`);
      const box = form.elements.state;
      if (state && (!box.value || box.value === guessed)) { box.value = state; guessed = state; showOne(box); }
      refresh();
    } catch { /* checked again when ordering */ }
  });
  const showOne = (el) => {
    el.removeAttribute('aria-invalid');
    const note = document.getElementById(`${el.id}-msg`);
    if (note) note.hidden = true;
  };

  form.addEventListener('change', (e) => {
    if (e.target.name === 'shipping') shipping = e.target.value;
    if (['shipping', 'payment', 'state'].includes(e.target.name)) refresh();
    if (['email', 'phone'].includes(e.target.name) && store.get('coupon', '')) soon();
  });
  form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) showOne(e.target); });
  $('[data-coupon-form]', root).addEventListener('submit', (e) => {
    e.preventDefault();
    store.set('coupon', $('input', e.target).value.trim());
    refresh();
  });
  document.addEventListener('cart:change', refresh);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!quote || place.classList.contains('is-busy')) return;
    say('');
    busy(place, true);
    try {
      const { order, payment } = await api('/api/orders', {
        ...request(), checkoutId, customer: details(), note: store.get('note', ''), expectedTotal: quote.total,
        saveAddress: Boolean(form.elements.saveAddress?.checked),
      });
      // The order page empties the cart once the order is confirmed.
      if (!single) sessionStorage.setItem('tb.clear', order.id);
      if (payment) await payFor(order, payment);
      else location.href = `/order/${order.id}?key=${order.key}&new=1`;
    } catch (err) {
      if (err.quote) paint(err.quote);
      if (!(err.fields && showErrors(form, err.fields))) say(err.message);
      busy(place, false);
    }
  });
  addEventListener('pageshow', (e) => { if (e.persisted) busy(place, false); });

  const summary = $('[data-summary]', root);
  if (innerWidth <= 900) summary.open = false;
  return refresh();
}

/* ---------- Order page ---------- */

export function initOrder() {
  const root = $('[data-order]');
  const order = { id: root.dataset.order, key: root.dataset.key };
  if (root.dataset.ok && sessionStorage.getItem('tb.clear') === order.id) {
    sessionStorage.removeItem('tb.clear');
    cart.clear();
  }

  const btn = $('[data-pay-again]', root);
  btn?.addEventListener('click', async () => {
    const error = $('[data-pay-error]', root);
    error.hidden = true;
    busy(btn, true);
    try {
      const r = await api(`/api/orders/${order.id}/pay`, { key: order.key });
      await payFor(order, r.payment);
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      busy(btn, false);
    }
  });

  // Some banks confirm a few seconds late. Check quietly, then show the finished page.
  if (btn && root.dataset.fresh) {
    let tries = 0;
    const t = setInterval(async () => {
      if (++tries > 8) { clearInterval(t); return; }
      const page = await fetch(location.href).then((r) => r.text()).catch(() => '');
      if (page.includes('data-ok="1"')) { clearInterval(t); location.reload(); }
    }, 4000);
  }
}
