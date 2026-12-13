import { $, $$, api, esc, icon, openDialog, rupees, store, toast } from './core.js';

const keyOf = (i) => `${i.id}|${i.color}|${i.size}`;

export const cart = {
  items: () => store.get('cart', []),
  write(items) {
    store.set('cart', items);
    cart.paintCount();
    document.dispatchEvent(new CustomEvent('cart:change'));
  },
  add(item) {
    const items = cart.items();
    const same = items.find((i) => keyOf(i) === keyOf(item));
    if (same) same.qty = Math.min(10, same.qty + item.qty);
    else items.push(item);
    cart.write(items);
  },
  setQty(key, qty) {
    cart.write(cart.items().map((i) => (keyOf(i) === key ? { ...i, qty } : i)).filter((i) => i.qty > 0));
  },
  clear() {
    store.set('coupon', '');
    store.set('note', '');
    cart.write([]);
  },
  paintCount() {
    const n = cart.items().reduce((t, i) => t + i.qty, 0);
    $$('[data-cart-count]').forEach((c) => { c.textContent = n; c.hidden = !n; });
  },
};

/** Asks the shop for real prices, then tidies the saved cart to match what is in stock. */
export async function quoteCart(extra = {}) {
  const items = cart.items();
  const place = store.get('place', {});
  const q = await api('/api/quote', { items, coupon: store.get('coupon', ''), state: place.state, ...extra });
  const real = new Map(q.lines.map((l) => [l.key, l]));
  const tidy = items.filter((i) => real.has(keyOf(i))).map((i) => ({ ...i, qty: real.get(keyOf(i)).qty }));
  if (JSON.stringify(tidy) !== JSON.stringify(items)) {
    store.set('cart', tidy);
    cart.paintCount();
  }
  return q;
}

/* ---------- Shared markup ---------- */

export const linesMarkup = (q) => q.lines.map((l) => `<div class="line ${l.soldOut ? 'is-out' : ''}">
  <a href="${esc(l.url)}" tabindex="-1" aria-hidden="true"><img src="${esc(l.image)}" alt="" width="84" height="112"></a>
  <div class="line__what"><a href="${esc(l.url)}">${esc(l.title)}</a><span>${esc(l.colorName)}, ${esc(l.size)}</span>${l.soldOut ? '<span class="line__out">Sold out. Please remove it.</span>' : ''}</div>
  <div class="line__price">${l.soldOut ? '' : `${l.compareAt ? `<del>${rupees(l.compareAt * l.qty)}</del>` : ''}${rupees(l.total)}`}</div>
  <div class="line__tools">${l.soldOut ? '<span></span>' : `<div class="qty" role="group" aria-label="Quantity of ${esc(l.title)}">
      <button type="button" data-line="${esc(l.key)}" data-to="${l.qty - 1}" aria-label="One less">${icon('minus')}</button><output>${l.qty}</output>
      <button type="button" data-line="${esc(l.key)}" data-to="${l.qty + 1}" aria-label="One more" ${l.qty >= l.max ? 'disabled' : ''}>${icon('plus')}</button></div>`}
    <button type="button" class="link" data-line="${esc(l.key)}" data-to="0">Remove</button></div>
</div>`).join('');

export const noticesMarkup = (q) => q.notices.map((n) => `<p class="notice">${esc(n)}</p>`).join('');

export const totalsMarkup = (q, { delivery = true } = {}) => `<dl class="totals">
  <div><dt>Subtotal</dt><dd>${rupees(q.subtotal)}</dd></div>
  ${q.discount ? `<div class="totals__off"><dt>${esc(q.discount.label)}</dt><dd>−${rupees(q.discount.amount)}</dd></div>` : ''}
  ${delivery ? `<div><dt>${esc(q.shipping.label)}</dt><dd>${q.shipping.amount ? rupees(q.shipping.amount) : 'Free'}</dd></div>` : ''}
  ${q.codFee ? `<div><dt>Cash on delivery charge</dt><dd>${rupees(q.codFee)}</dd></div>` : ''}
  <div class="totals__sum"><dt>Total</dt><dd>${rupees(q.total)}</dd></div>
</dl>`;

const helpMarkup = (q) =>
  (q.nudge ? `<p class="nudge">${esc(q.nudge)}</p>` : '') +
  (q.freeDelivery?.left ? `<p class="nudge">Add ${rupees(q.freeDelivery.left)} more for free delivery.</p>` : '') +
  (q.couponNote ? `<p class="nudge">${esc(q.couponNote)}</p>` : '');

const couponChip = (q) => (q.coupon ? `<p class="coupon-on"><span>Code <b>${esc(q.coupon)}</b> added</span><button type="button" class="link" data-coupon-off>Remove</button></p>` : '');

const emptyMarkup = `<div class="empty"><h3>Your cart is empty</h3><p>Pick a size on anything you like and it will show up here.</p><a class="btn btn--main" href="/collections/all">Browse all clothing</a></div>`;

/* ---------- Side cart ---------- */

let turn = 0;
let message = '';

async function drawDrawer() {
  const body = $('[data-cart-body]');
  const foot = $('[data-cart-foot]');
  const mine = ++turn;
  if (!cart.items().length) { body.innerHTML = emptyMarkup; foot.hidden = true; return; }
  if (!body.children.length) body.innerHTML = '<p class="muted">Getting your cart…</p>';
  try {
    const q = await quoteCart();
    if (mine !== turn) return;
    const note = message ? `<p class="added">${icon('check')}${esc(message)}</p>` : '';
    message = '';
    if (!q.lines.length) { body.innerHTML = noticesMarkup(q) + emptyMarkup; foot.hidden = true; return; }
    body.innerHTML = note + noticesMarkup(q) + linesMarkup(q);
    $('[data-cart-totals]', foot).innerHTML = helpMarkup(q) + couponChip(q) + totalsMarkup(q);
    showCouponError(foot, q);
    $('[data-checkout]', foot).dataset.ready = q.ready ? '1' : '';
    foot.hidden = false;
  } catch (err) {
    if (mine === turn) { body.innerHTML = `<p class="alert">${esc(err.message)}</p>`; foot.hidden = true; }
  }
}

export function openCart(added) {
  message = added || '';
  openDialog('cart');
  return drawDrawer();
}

const showCouponError = (root, q) => {
  const el = $('[data-coupon-error]', root);
  if (!el) return;
  el.textContent = q.couponError;
  el.hidden = !q.couponError;
  // A code that doesn't work shouldn't follow the shopper to checkout.
  if (q.couponError) store.set('coupon', '');
};

export function initCart() {
  const drawer = $('#cart');
  drawer.addEventListener('opened', drawDrawer);
  document.addEventListener('cart:change', () => { if (drawer.open) drawDrawer(); });
  addEventListener('storage', (e) => {
    if (e.key === 'tb.cart') { cart.paintCount(); document.dispatchEvent(new CustomEvent('cart:change')); }
  });

  document.addEventListener('click', (e) => {
    const step = e.target.closest('[data-line]');
    if (step) { cart.setQty(step.dataset.line, Number(step.dataset.to)); return; }
    if (e.target.closest('[data-coupon-off]')) {
      store.set('coupon', '');
      document.dispatchEvent(new CustomEvent('cart:change'));
      return;
    }
    const out = e.target.closest('[data-checkout]');
    if (out && !out.dataset.ready) { e.preventDefault(); toast('Remove the sold-out item first.'); }
  });

  $$('[data-cart-tool]', drawer).forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    $$('[data-cart-tool]', drawer).forEach((x) => x.setAttribute('aria-expanded', String(x === b && open)));
    $$('[data-cart-panel]', drawer).forEach((p) => { p.hidden = !(open && p.dataset.cartPanel === b.dataset.cartTool); });
    if (open) $('textarea, input', $(`[data-cart-panel="${b.dataset.cartTool}"]`, drawer)).focus();
  }));
  const fold = () => {
    $$('[data-cart-tool]', drawer).forEach((x) => x.setAttribute('aria-expanded', 'false'));
    $$('[data-cart-panel]', drawer).forEach((p) => { p.hidden = true; });
  };

  const note = $('#cart-note');
  note.value = store.get('note', '');
  $('[data-cart-panel="note"]', drawer).addEventListener('submit', (e) => {
    e.preventDefault();
    store.set('note', note.value.trim());
    fold();
    toast('Note saved');
  });

  $('[data-cart-panel="coupon"]', drawer).addEventListener('submit', async (e) => {
    e.preventDefault();
    store.set('coupon', $('#cart-coupon').value.trim());
    await drawDrawer();
    if (store.get('coupon', '')) { fold(); $('#cart-coupon').value = ''; }
  });

  const place = store.get('place', {});
  $('#cart-pin').value = place.pin || '';
  $('#cart-state').value = place.state || '';
  $('[data-cart-panel="delivery"]', drawer).addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('[data-delivery-result]', drawer);
    const pin = $('#cart-pin').value.trim();
    try {
      const r = await api(`/api/delivery?pin=${encodeURIComponent(pin)}&state=${encodeURIComponent($('#cart-state').value)}`);
      $('#cart-state').value = r.state;
      store.set('place', { pin, state: r.state });
      const q = await quoteCart();
      box.innerHTML = r.options.map((o) => {
        const cost = q.shipping.options.find((x) => x.id === o.id)?.amount;
        return `<p><b>${esc(o.label)}</b>, ${cost ? rupees(cost) : 'free'}<br>Arrives ${esc(o.dates)}</p>`;
      }).join('');
    } catch (err) { box.innerHTML = `<p class="field__error">${esc(err.message)}</p>`; }
  });

  cart.paintCount();
}

/* ---------- Full cart page ---------- */

export function initCartPage() {
  const root = $('[data-cart-page]');
  let seq = 0;
  const draw = async () => {
    const mine = ++seq;
    if (!cart.items().length) { root.innerHTML = emptyMarkup; return; }
    try {
      const q = await quoteCart();
      if (mine !== seq) return;
      if (!q.lines.length) { root.innerHTML = noticesMarkup(q) + emptyMarkup; return; }
      root.innerHTML = `${noticesMarkup(q)}<div class="cartpage"><div>${linesMarkup(q)}</div><aside class="cartpage__side" aria-label="Cart total">
        ${helpMarkup(q)}
        ${q.coupon ? couponChip(q) : `<form class="cart-panel__row" data-page-coupon novalidate><input aria-label="Coupon code" placeholder="Coupon code" maxlength="30" autocomplete="off"><button class="btn btn--line btn--small">Apply</button></form>`}
        <p class="field__error" data-coupon-error role="alert" hidden></p>
        <div class="field"><label for="page-note">Note for your order <small>optional</small></label><textarea id="page-note" rows="2" maxlength="500">${esc(store.get('note', ''))}</textarea></div>
        ${totalsMarkup(q)}
        <a class="btn btn--gold btn--wide" href="/checkout" data-checkout data-ready="${q.ready ? '1' : ''}">${icon('lock')}Check out</a>
        <a class="link link--center" href="/collections/all">Keep shopping</a></aside></div>`;
      showCouponError(root, q);
      $('#page-note').addEventListener('input', (e) => store.set('note', e.target.value.trim()));
      $('[data-page-coupon]', root)?.addEventListener('submit', (e) => {
        e.preventDefault();
        store.set('coupon', $('input', e.target).value.trim());
        draw();
      });
    } catch (err) { root.innerHTML = `<p class="alert">${esc(err.message)}</p>`; }
  };
  document.addEventListener('cart:change', draw);
  return draw();
}
