import { brightness } from '../art.js';
import { html, raw, rupees } from '../util.js';

/* ---------- Icons ---------- */

const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.700 2 7.500 6"/>',
  heart: '<path d="M12 20.200S3.800 15.400 3.800 9.300A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 8.200 2.100c0 6.100-8.200 10.900-8.200 10.900Z"/>',
  bag: '<path d="M5.200 8.500h13.600l1 12H4.200l1-12Z"/><path d="M8.800 11V7a3.200 3.200 0 0 1 6.400 0v4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m14.500 5-7 7 7 7"/>',
  right: '<path d="m9.500 5 7 7-7 7"/>',
  down: '<path d="m5.500 9 6.500 6.500L18.500 9"/>',
  up: '<path d="M12 20V5M5.500 11.500 12 5l6.500 6.500"/>',
  home: '<path d="M4 11.500 12 4.500l8 7V20h-5.500v-5h-5v5H4v-8.500Z"/>',
  grid: '<path d="M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM13.500 13.500h6v6h-6z"/>',
  filter: '<path d="M4 7.500h8.500M18.500 7.500H20M4 16.500h1.500M11.500 16.500H20"/><circle cx="15.500" cy="7.500" r="2.700"/><circle cx="8.500" cy="16.500" r="2.700"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  zoom: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500M11 8.300v5.400M8.300 11h5.400"/>',
  ruler: '<path d="M3.500 15.500 15.500 3.500l5 5-12 12-5-5Z"/><path d="m7 12 2 2M10 9l2.600 2.600M13 6l2 2"/>',
  question: '<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.400-1.200.9-1.200 1.800M12 16.300v.2"/>',
  share: '<path d="M12 14.500V4M8 7.500 12 3.500l4 4M5.500 12v8h13v-8"/>',
  truck: '<path d="M3 6.500h11v10H3zM14 10h4l3 3.300v3.200h-7"/><circle cx="7.500" cy="17.500" r="1.800"/><circle cx="17.300" cy="17.500" r="1.800"/>',
  cash: '<path d="M3 7h18v10H3z"/><circle cx="12" cy="12" r="2.400"/><path d="M6 10v4M18 10v4"/>',
  swap: '<path d="M4 9h14l-3.500-3.500M20 15H6l3.500 3.500"/>',
  tag: '<path d="M4 4.500h7.500l8.500 8.500-7 7L4 11.500v-7Z"/><circle cx="8.300" cy="8.800" r="1.300"/>',
  note: '<path d="M5 4h14v11l-5 5H5V4Z"/><path d="M14 20v-5h5M8.500 8.500h7M8.500 12h4"/>',
  trash: '<path d="M5 7h14M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.300 10.500v6M13.700 10.500v6"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  play: '<path d="M8 5.500v13l10.500-6.500L8 5.500Z"/>',
  pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>',
  lock: '<path d="M5.500 10.500h13v9h-13z"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
  mail: '<path d="M3.500 6h17v12h-17z"/><path d="m4 6.500 8 6.500 8-6.500"/>',
};

export const sprite = raw(
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(ICONS)
    .map(([id, d]) => `<symbol id="i-${id}" viewBox="0 0 24 24">${d}</symbol>`)
    .join('')}</defs></svg>`,
);

export const icon = (name, cls = '') => raw(`<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`);

/* ---------- Small pieces ---------- */

export const price = (p) => (p.soon ? html`<p class="price price--soon">Price coming soon</p>` : html`<p class="price">
  ${p.compareAt
    ? html`<span class="vh">Now</span><ins>${rupees(p.price)}</ins><span class="vh">was</span><del>${rupees(p.compareAt)}</del><span class="price__off">${p.off}% off</span>`
    : html`<ins>${rupees(p.price)}</ins>`}
</p>`);

export const stars = (n, extra = '') =>
  html`<span class="stars ${extra}" style="--r:${n}" role="img" aria-label="${Number(n).toFixed(1).replace(/\.0$/, '')} out of 5 stars"></span>`;

export const swatch = (c, attrs = '') =>
  html`<span class="swatch" style="--c:${c.hex};--t:${brightness(c.hex) > 0.6 ? '#17132b' : '#ffffff'}" ${raw(attrs)}></span>`;

export const heart = (p) => html`<button type="button" class="heart" data-wish="${p.id}" aria-pressed="false" aria-label="Save ${p.title} to wishlist">${icon('heart')}</button>`;

export const rail = (label, items, { cls = '', counter = false } = {}) => html`<div class="rail ${cls}" data-rail>
  <div class="rail__track" data-track role="group" aria-label="${label}" tabindex="0">${items}</div>
  <div class="rail__nav">
    <button type="button" class="round" data-prev aria-label="Scroll left">${icon('left')}</button>
    ${counter && html`<span class="rail__count" data-count aria-hidden="true"></span>`}
    <button type="button" class="round" data-next aria-label="Scroll right">${icon('right')}</button>
  </div>
</div>`;

/* ---------- Product card ---------- */

export function card(p, { eager = false } = {}) {
  const first = p.colors.find((c) => c.inStock) || p.colors[0];
  const href = p.colors.length > 1 ? `${p.url}?color=${first.slug}` : p.url;
  const [one, two] = first.images;
  return html`<article class="card" data-card data-id="${p.id}">
  <div class="card__media">
    <a class="card__photo" href="${href}" tabindex="-1" aria-hidden="true" data-card-link>
      <img class="card__img" src="${one.src}" alt="" width="450" height="600" loading="${eager ? 'eager' : 'lazy'}" decoding="async" draggable="false">
      ${two && html`<img class="card__img card__img--two" src="${two.src}" alt="" width="450" height="600" loading="lazy" decoding="async" draggable="false">`}
    </a>
    ${!p.inStock && !p.soon ? html`<span class="flag flag--out">Sold out</span>` : p.off ? html`<span class="flag">${p.off}% off</span>` : p.tags.includes('new') && html`<span class="flag flag--new">New</span>`}
    ${heart(p)}
    <button type="button" class="card__quick" data-quick="${p.handle}" aria-label="Quick view of ${p.title}">
      ${icon('bag')}<span>${p.inStock ? (p.sizes.length > 1 ? 'Choose size' : 'Quick view') : 'Quick view'}</span>
    </button>
  </div>
  <div class="card__text">
    <h3 class="card__title"><a href="${href}" data-card-link>${p.title}</a></h3>
    ${price(p)}
    ${p.rating && html`<p class="card__rating">${stars(p.rating.avg)} <span>${p.rating.count}</span></p>`}
    ${p.colors.length > 1 && html`<div class="card__colors" role="group" aria-label="Colours">${p.colors.map(
      (c) => html`<button type="button" class="swatch-btn" data-swatch data-href="${p.url}?color=${c.slug}" data-one="${c.images[0].src}" data-two="${c.images[1]?.src || ''}" aria-pressed="${String(c === first)}" aria-label="Show in ${c.name}" title="${c.name}">${swatch(c)}</button>`,
    )}</div>`}
    <p class="card__about">${p.description}</p>
  </div>
</article>`;
}

/* ---------- Choosing colour, size and quantity. Shared by product page and quick view. ---------- */

export function buyForm(p, { colour, uid, chart }) {
  if (p.soon) {
    return html`<div class="soon"><p><b>Not on sale yet.</b> We’re adding the price and sizes for this piece. Tap the heart to save it, or ask us when it will be ready.</p>
      ${uid === 'main' && html`<button type="button" class="btn btn--main btn--wide" data-open="ask">Ask about this piece</button>`}</div>`;
  }
  const { at, inches } = chart;
  const single = p.sizes.length === 1;
  return html`<form class="buy" data-buy data-uid="${uid}" novalidate>
  <fieldset class="opt">
    <legend class="opt__label">Colour <span data-colour-name>${colour.name}</span></legend>
    <div class="opt__row">${p.colors.map(
      (c) => html`<label class="pick pick--colour" title="${c.name}">
        <input type="radio" name="colour-${uid}" value="${c.slug}" ${raw(c === colour ? 'checked' : '')} data-colour>
        ${swatch(c)}<span class="vh">${c.name}${c.inStock ? '' : ', sold out'}</span>
      </label>`,
    )}</div>
  </fieldset>

  <fieldset class="opt" data-size-group aria-describedby="size-error-${uid}">
    <legend class="opt__label">Size <span data-size-name>${single ? p.sizes[0] : 'choose one'}</span></legend>
    <div class="opt__row">${p.sizes.map((s) => {
      const left = colour.stock[s];
      return html`<label class="pick pick--size ${left ? '' : 'is-out'}" data-size-pick="${s}">
        <input type="radio" name="size-${uid}" value="${s}" ${raw(left ? '' : 'disabled')} ${raw(single && left ? 'checked' : '')} data-size>
        <span><b>${s}</b>${inches.has(s) && String(inches.get(s)) !== s && html`<small>${inches.get(s)} in</small>`}<span class="vh" data-size-out>${left ? '' : ', sold out'}</span></span>
      </label>`;
    })}</div>
    <p class="opt__error" id="size-error-${uid}" data-size-error role="alert" hidden></p>
    ${!single && html`<button type="button" class="link link--icon" data-open="size-guide" data-chart="${at}">${icon('ruler')}Size guide</button>`}
  </fieldset>

  <p class="buy__stock" data-stock aria-live="polite"></p>

  <div class="buy__row">
    <div class="qty" role="group" aria-label="Quantity">
      <button type="button" data-step="-1" aria-label="One less">${icon('minus')}</button>
      <input type="number" inputmode="numeric" min="1" max="10" value="1" aria-label="Quantity" data-qty>
      <button type="button" data-step="1" aria-label="One more">${icon('plus')}</button>
    </div>
    <button type="submit" class="btn btn--main" data-add>Add to cart</button>
  </div>
  <button type="button" class="btn btn--gold btn--wide" data-buy-now>Buy it now</button>
</form>`;
}

/** Product facts the browser needs to switch colours and check stock. */
export const productData = (p) => ({
  id: p.id, title: p.title, handle: p.handle, url: p.url, price: p.price, sizes: p.sizes,
  colors: p.colors.map(({ name, slug, hex, images, stock, inStock }) => ({ name, slug, hex, images, stock, inStock })),
});

/* ---------- Policy text: "## heading", "- bullet", blank line = new paragraph ---------- */

/** A link to an information page, or plain words if the owner removed that page. */
export const pageLink = (settings, handle, words, { newTab = false } = {}) =>
  settings.pages.some((p) => p.handle === handle)
    ? html`<a href="/pages/${handle}" ${raw(newTab ? 'target="_blank" rel="noopener"' : '')}>${words}</a>`
    : words;

export function fillText(settings, value, gateway = null) {
  const { standard, express, cod } = settings.shipping;
  const { multiBuy } = settings.offers;
  const money = (n) => rupees(Math.round(Number(n) * 100));
  const words = {
    brand: settings.brand.name,
    legalName: settings.contact.legalName || settings.brand.name,
    email: settings.contact.email || 'the address on our contact page',
    phone: settings.contact.phone || '',
    returnDays: String(settings.returns.days),
    refundDays: String(settings.returns.refundDays),
    offerLine: multiBuy.enabled
      ? `Buy ${multiBuy.minItems} or more pieces and ${multiBuy.percent}% comes off your cart by itself.`
      : 'When an offer is running, it shows in your cart.',
    standardDays: `${standard.minDays} to ${standard.maxDays}`,
    shippingCost:
      (!Number(standard.fee)
        ? 'Standard delivery is free on every order.'
        : `Standard delivery costs ${money(standard.fee)}.${Number(standard.freeOver) > 0 ? ` It is free on orders of ${money(standard.freeOver)} or more.` : ''}`) +
      (express.enabled ? ` Express delivery costs ${money(express.fee)} and takes ${express.minDays} to ${express.maxDays} days.` : ''),
    codLine: cod.enabled
      ? `You can pay in cash when your parcel arrives${Number(cod.maxOrder) > 0 ? `, on orders up to ${money(cod.maxOrder)}` : ''}.${Number(cod.fee) > 0 ? ` There is a ${money(cod.fee)} handling charge.` : ''}`
      : 'Cash on delivery isn’t available at the moment. You can pay online.',
  };
  const online = gateway?.ready && gateway.live ? `You can pay online by ${gateway.label}.` : '';
  words.paymentLine = [online, cod.enabled && words.codLine].filter(Boolean).join(' ') || 'Checkout shows the ways you can pay.';
  return String(value ?? '').replace(/\{\{(\w+)\}\}/g, (m, k) => words[k] ?? m);
}

export function prose(value) {
  return String(value)
    .split(/\n{2,}/)
    .flatMap((block) => {
      const lines = block.split('\n').filter((l) => l.trim());
      const parts = [];
      let bullets = [];
      let para = [];
      const flush = () => {
        if (para.length) parts.push(html`<p>${para.map((l, i) => html`${i > 0 && raw('<br>')}${l}`)}</p>`);
        if (bullets.length) parts.push(html`<ul>${bullets.map((b) => html`<li>${b}</li>`)}</ul>`);
        para = [];
        bullets = [];
      };
      for (const l of lines) {
        if (l.startsWith('## ')) { flush(); parts.push(html`<h2>${l.slice(3)}</h2>`); }
        else if (l.startsWith('- ')) { if (para.length) flush(); bullets.push(l.slice(2)); }
        else { if (bullets.length) flush(); para.push(l); }
      }
      flush();
      return parts;
    });
}
