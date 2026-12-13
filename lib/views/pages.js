import { applyFilters, childrenOf, collectionList, facets, inCollection, listProducts, pathTo, sketchOf, SORTS, sortProducts } from '../catalog.js';
import { STATUS } from '../orders.js';
import { deliveryDates } from '../pricing.js';
import { html, isHex, jsonScript, longDate, raw, rupees, safeUrl } from '../util.js';
import { STATES } from '../india.js';
import { buyForm, card, fillText, heart, icon, pageLink, price, productData, prose, rail, stars } from './components.js';
import { layout } from './layout.js';

export const PAGE_SIZE = 12;

const crumbs = (items) => html`<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([label, to]) =>
  to ? html`<li><a href="${to}">${label}</a></li>` : html`<li aria-current="page">${label}</li>`)}</ol></nav>`;

/** The uploaded picture, or a drawn rail with some of the products it leads to. */
function picture(image, seed, { w = 1200, h = 900, tint = '#2f22c9', from = [], count = 5 } = {}) {
  if (safeUrl(image)) return safeUrl(image);
  // Once products have real photos, show one of those. Each spot takes a different one.
  const real = from.filter((p) => !p.colors[0].images[0]?.placeholder);
  if (real.length) return real[[...seed].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7) % real.length].colors[0].images[0].src;
  // Spread the garments and colours out so the rail doesn't show five black T-shirts.
  const seen = new Set();
  const mixed = [...from.filter((p) => !seen.has(p.sketch) && seen.add(p.sketch)), ...from];
  const items = mixed.slice(0, count).map((p, i) => `${p.sketch}-${(p.colors[i % p.colors.length] || p.colors[0]).hex.slice(1)}`);
  return `/art/rack/${encodeURIComponent(seed)}.svg?w=${w}&h=${h}&t=${(isHex(tint) ? tint : '#2f22c9').slice(1)}&items=${items.join('_')}`;
}

/* ---------- Home ---------- */

export function homePage(ctx) {
  const s = ctx.settings;
  const all = listProducts(ctx.db);
  const byHandle = new Map(collectionList(ctx.db).map((c) => [c.handle, c]));
  /** The products behind a link such as /collections/shirts. */
  const behind = (link) => {
    const c = byHandle.get(String(link).replace(/^\/collections\//, ''));
    return c ? all.filter((p) => inCollection(p, c)) : all;
  };

  const slides = s.home.slides.map((sl, i) => html`<article class="hero__slide ${i ? '' : 'is-on'}" data-slide style="--slide:${isHex(sl.colour) ? sl.colour : '#2f22c9'}" aria-roledescription="slide" aria-label="${i + 1} of ${s.home.slides.length}">
    <div class="hero__text">
      ${raw(i ? '<h2' : '<h1')} class="hero__title">${sl.heading}${raw(i ? '</h2>' : '</h1>')}
      <p>${sl.text}</p>
      ${sl.button && html`<a class="btn btn--gold" href="${safeUrl(sl.link, '/collections/all')}">${sl.button}</a>`}
    </div>
    <div class="hero__art"><img src="${picture(sl.image, `slide-${i}`, { w: 1300, h: 1000, tint: sl.colour, from: behind(sl.link) })}" alt="" width="1300" height="1000" ${raw(i ? 'loading="lazy"' : 'fetchpriority="high"')} draggable="false"></div>
  </article>`);

  const cats = s.home.categories.map((h) => byHandle.get(h)).filter(Boolean).map((c, i) => {
    const inside = all.filter((p) => inCollection(p, c));
    return html`<a class="cat" href="/collections/${c.handle}" draggable="false">
      <span class="cat__art ${safeUrl(c.image) || inside.some((p) => !p.colors[0].images[0]?.placeholder) ? '' : 'cat__art--drawn'}"><img src="${safeUrl(c.image) || inside.find((p) => !p.colors[0].images[0]?.placeholder)?.colors[0].images[0].src || `/art/product/cat-${c.handle}.svg?g=${inside[0]?.sketch || sketchOf({ categories: [c.handle] })}&c=${(inside[0]?.colors[i % inside[0].colors.length].hex || '#25335f').slice(1)}`}" alt="" width="600" height="760" loading="lazy" draggable="false"></span>
      <span class="cat__name">${c.title}</span><span class="cat__n">${inside.length} ${inside.length === 1 ? 'style' : 'styles'}</span>
    </a>`;
  });

  const row = (r) => {
    const c = byHandle.get(r.collection);
    const items = c ? all.filter((p) => inCollection(p, c)).slice(0, Number(r.count) || 10) : [];
    if (!items.length) return '';
    return html`<section class="block wrap">
      <div class="block__head"><h2>${r.title}</h2><a class="link" href="/collections/${c.handle}">View All<span class="vh"> ${c.title}</span></a></div>
      ${r.style === 'slider' ? rail(r.title, items.map((p) => card(p)), { cls: 'rail--cards' }) : html`<div class="cards" data-cols="5">${items.map((p) => card(p))}</div>`}
    </section>`;
  };
  const rows = s.home.rows.map(row);

  const body = html`
<section class="hero" data-hero aria-roledescription="carousel" aria-label="Highlights" tabindex="0">
  <div class="hero__stage">${slides}</div>
  ${s.home.slides.length > 1 && html`<div class="hero__nav">
    <button type="button" class="round" data-hero-prev aria-label="Previous slide">${icon('left')}</button>
    <div class="hero__dots">${s.home.slides.map((_, i) => html`<button type="button" data-dot="${i}" aria-label="Slide ${i + 1}" ${raw(i ? '' : 'aria-current="true"')}><i></i></button>`)}</div>
    <button type="button" class="round" data-hero-next aria-label="Next slide">${icon('right')}</button>
    <button type="button" class="round" data-hero-pause aria-label="Pause slides"><span class="is-pause">${icon('pause')}</span><span class="is-play">${icon('play')}</span></button>
  </div>`}
</section>

<section class="block wrap"><div class="block__head"><h2>Shop by category</h2></div>${rail('Categories', cats, { cls: 'rail--cats', counter: true })}</section>

${rows.slice(0, 2)}

${s.home.banners.length > 0 && html`<section class="wrap block duo" aria-label="Featured styles">${s.home.banners.map((b, i) => html`<a class="banner" href="${safeUrl(b.link, '/collections/all')}" style="--slide:${isHex(b.colour) ? b.colour : '#2f22c9'}">
  <img src="${picture(b.image, `banner-${i}`, { w: 900, h: 640, tint: b.colour, from: behind(b.link), count: 4 })}" alt="" width="900" height="640" loading="lazy">
  <span class="banner__text"><strong>${b.heading}</strong><span>${b.text}</span><span class="banner__go">Shop now ${icon('right')}</span></span>
</a>`)}</section>`}

${s.home.occasions.length > 0 && html`<section class="block wrap"><div class="block__head"><h2>Dress for the day</h2></div><div class="trio">${s.home.occasions.map((o, i) => html`<a class="occasion" href="${safeUrl(o.link, '/collections/all')}">
  <img src="${picture(o.image, `day-${i}`, { w: 800, h: 620, tint: o.colour, from: behind(o.link), count: 4 })}" alt="" width="800" height="620" loading="lazy"><span>${o.heading}</span>
</a>`)}</div></section>`}

${rows.slice(2)}

<section class="block wrap faq">
  <div class="faq__intro"><h2>Before you order</h2><p>${s.brand.name} delivers across India. These are the questions shoppers ask most.</p><a class="btn btn--line" href="/contact">Ask us something else</a></div>
  <div class="faq__list">${s.home.faqs.map((f) => html`<details class="fold" name="faq"><summary>${f.q}${icon('down')}</summary><div><p>${fillText(s, f.a, ctx.gateway)}</p></div></details>`)}</div>
</section>`;

  return layout(ctx, {
    home: true, page: 'home', body,
    ld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: s.brand.name, url: ctx.origin }],
  });
}

/* ---------- Collections and search results ---------- */

export function gridItems(list, page) {
  const end = page * PAGE_SIZE;
  return { cards: list.slice(end - PAGE_SIZE, end).map((p, i) => card(p, { eager: page === 1 && i < 4 })), more: list.length > end };
}

export function chipsFor(f, fx) {
  const chips = [];
  const add = (label, key, value) => chips.push(html`<button type="button" class="chip chip--on" data-unset="${key}" data-value="${value}" aria-label="Remove filter ${label}">${label}${icon('close')}</button>`);
  f.stock.forEach((v) => add(v === 'in' ? 'In stock' : 'Sold out', 'stock', v));
  f.sizes.forEach((v) => add(`Size ${v}`, 'size', v));
  f.colors.forEach((v) => add(fx.colors.find((c) => c.slug === v)?.name || v, 'color', v));
  if (f.min !== null || f.max !== null) add(`₹${f.min ?? fx.minPrice} to ₹${f.max ?? fx.maxPrice}`, 'price', '');
  return chips.length ? html`${chips}<button type="button" class="link" data-unset="all">Clear all</button>` : '';
}

export function listingPage(ctx, { base, filters: f, title, description, path, trail = [], nearby = [], query = '', suggestions = [] }) {
  const fx = facets(base);
  const list = sortProducts(ctx.db, applyFilters(base, f), f.sort);
  const { cards, more } = gridItems(list, 1);
  const lo = f.min ?? fx.minPrice;
  const hi = f.max ?? fx.maxPrice;
  const check = (name, value, label, n, on, lead = '') => html`<label class="check"><input type="checkbox" name="${name}" value="${value}" ${raw(on ? 'checked' : '')}>${lead}<span>${label}</span><small>${n}</small></label>`;

  const filters = html`<form class="filters" data-filters action="${path}" aria-label="Filters">
    ${query && html`<input type="hidden" name="q" value="${query}">`}
    <div class="filters__head"><h2>Filters</h2><button type="button" class="icon-btn" data-close aria-label="Close filters">${icon('close')}</button></div>
    <div class="filters__body">
    <details class="fold" open><summary>Availability${icon('down')}</summary><div>
      ${check('stock', 'in', 'In stock', fx.inStock, f.stock.includes('in'))}${check('stock', 'out', 'Sold out', fx.outOfStock, f.stock.includes('out'))}
    </div></details>
    <details class="fold" open ${raw(fx.maxPrice > fx.minPrice ? '' : 'hidden')}><summary>Price${icon('down')}</summary><div>
      <div class="range" data-range data-min="${fx.minPrice}" data-max="${fx.maxPrice}">
        <div class="range__bar"><i></i></div>
        <input type="range" min="${fx.minPrice}" max="${fx.maxPrice}" value="${lo}" step="1" aria-label="Lowest price" data-lo>
        <input type="range" min="${fx.minPrice}" max="${fx.maxPrice}" value="${hi}" step="1" aria-label="Highest price" data-hi>
      </div>
      <div class="range__nums">
        <label>₹<input type="number" name="min" inputmode="numeric" min="0" value="${f.min ?? ''}" placeholder="${fx.minPrice}" aria-label="From"></label><span>to</span>
        <label>₹<input type="number" name="max" inputmode="numeric" min="0" value="${f.max ?? ''}" placeholder="${fx.maxPrice}" aria-label="To"></label>
      </div>
    </div></details>
    ${fx.sizes.length > 0 && html`<details class="fold" open><summary>Size${icon('down')}</summary><div class="filters__sizes">${fx.sizes.map(([x]) => html`<label class="pick pick--size pick--mini"><input type="checkbox" name="size" value="${x}" ${raw(f.sizes.includes(x) ? 'checked' : '')}><span><b>${x}</b></span></label>`)}</div></details>`}
    ${fx.colors.length > 0 && html`<details class="fold" open><summary>Colour${icon('down')}</summary><div>${fx.colors.map((c) => check('color', c.slug, c.name, c.n, f.colors.includes(c.slug), html`<span class="swatch swatch--mini" style="--c:${c.hex}"></span>`))}</div></details>`}
    </div>
    <div class="filters__foot"><button class="btn btn--main btn--wide" data-apply>Show results</button></div>
  </form>`;

  const body = html`<div class="wrap listing" data-listing data-path="${path}">
  ${crumbs([['Home', '/'], ...trail.map((c) => [c.title, c.url]), [title]])}
  <header class="listing__head"><h1>${title}</h1>${description && html`<p>${description}</p>`}</header>
  ${nearby.length > 1 && html`<nav class="nearby" aria-label="Categories"><ul>${nearby.map((c) => html`<li><a class="chip" href="${c.url}" ${raw(c.url === path ? 'aria-current="page"' : '')}>${c.title}</a></li>`)}</ul></nav>`}
  ${query !== null && path === '/search' && html`<form class="find" action="/search" role="search"><input type="search" name="q" value="${query}" aria-label="Search the shop" placeholder="Search for a style, colour or fabric"><button class="btn btn--main">Search</button></form>`}
  <div class="listing__bar">
    <button type="button" class="btn btn--line btn--small listing__filter" data-open-filters>${icon('filter')}Filters</button>
    <p class="listing__n" data-total aria-live="polite">${list.length} ${list.length === 1 ? 'style' : 'styles'}</p>
    <div class="views" role="group" aria-label="Layout">
      ${[['list', 'List'], ['1', 'One in a row'], ['2', 'Two in a row'], ['3', 'Three in a row'], ['4', 'Four in a row'], ['5', 'Five in a row']].map(([v, label]) => html`<button type="button" data-view="${v}" aria-label="${label}" aria-pressed="false"><i class="v v--${v}">${v === 'list' ? raw('<b></b><b></b><b></b>') : raw('<b></b>'.repeat(Number(v)))}</i></button>`)}
    </div>
    <label class="sort"><span>Sort by</span><select data-sort aria-label="Sort by">${SORTS.map(([id, label]) => html`<option value="${id}" ${raw(id === f.sort ? 'selected' : '')}>${label}</option>`)}</select></label>
  </div>
  <div class="chips listing__chips" data-chips>${chipsFor(f, fx)}</div>
  <div class="listing__main">
    <aside class="listing__side">${filters}</aside>
    <div>
      <div class="cards" data-grid data-cols="4">${cards}</div>
      <div class="listing__empty" data-empty ${raw(list.length ? 'hidden' : '')}>
        <h2>${base.length || query ? 'Nothing matches yet' : 'New pieces are on the way'}</h2><p>${query ? 'Try a shorter word, or look through these instead.' : base.length ? 'Remove a filter or two to see more styles.' : 'This part of the shop is being filled. Have a look around in the meantime.'}</p>
        ${base.length > 0 ? html`<button type="button" class="btn btn--main" data-unset="all">Clear filters</button>` : html`<a class="btn btn--main" href="/collections/all">See all clothing</a>`}
      </div>
      <div class="listing__more"><button type="button" class="btn btn--line" data-more ${raw(more ? '' : 'hidden')}>Load more</button></div>
    </div>
  </div>
  ${suggestions.length > 0 && html`<section class="block"><div class="block__head"><h2>You might like</h2></div>${rail('You might like', suggestions.map((p) => card(p)), { cls: 'rail--cards' })}</section>`}
</div>`;

  return layout(ctx, { title, description, path, page: 'listing', body, noindex: path === '/search' });
}

/* ---------- Product ---------- */

const gallery = (p, colour, { quick = false } = {}) => html`<div class="gallery ${quick ? 'gallery--quick' : ''}" data-gallery>
  <div class="gallery__thumbs" data-thumbs aria-label="Photos" role="group"></div>
  <div class="gallery__stage">
    <div class="gallery__track" data-photos tabindex="0" role="group" aria-label="Photos of ${p.title}">
      ${colour.images.map((im, i) => html`<button type="button" class="gallery__photo" data-zoom="${i}" aria-label="Open photo ${i + 1} larger"><img src="${im.src}" alt="${im.alt}" width="900" height="1200" ${raw(i ? 'loading="lazy"' : 'fetchpriority="high"')} draggable="false"></button>`)}
    </div>
    <button type="button" class="round gallery__prev" data-photo-prev aria-label="Previous photo">${icon('left')}</button>
    <button type="button" class="round gallery__next" data-photo-next aria-label="Next photo">${icon('right')}</button>
    <span class="gallery__count" data-photo-count aria-hidden="true"></span>
  </div>
</div>`;

/** The size table for this product: the one for its category, or the one that knows most of its sizes. */
function chartFor(ctx, p) {
  const { tables } = ctx.settings.sizeGuide;
  const groups = collectionList(ctx.db);
  const knows = (t) => p.sizes.filter((z) => t.rows.some((r) => String(r.size).split('/').some((x) => x.trim() === z))).length;
  const own = tables.findIndex((t) => { const c = groups.find((x) => x.handle === t.collection); return c && inCollection(p, c); });
  const best = tables.reduce((b, t, i) => (knows(t) > (b < 0 ? 0 : knows(tables[b])) ? i : b), -1);
  const at = own >= 0 ? own : best;
  if (at < 0) return { at: 0, inches: new Map() };
  const inches = new Map(tables[at].rows.flatMap((r) => String(r.size).split('/').map((x) => [x.trim(), r.values[0]])));
  return { at, inches };
}

const pickColour = (p, slug) => p.colors.find((c) => c.slug === slug) || p.colors.find((c) => c.inStock) || p.colors[0];

export function quickView(ctx, p) {
  const colour = pickColour(p, ctx.query.get('color'));
  return html`<button type="button" class="icon-btn modal__x" data-close aria-label="Close">${icon('close')}</button>
<div class="quick" data-product>
  ${gallery(p, colour, { quick: true })}
  <div class="quick__info">
    <h2>${p.title}</h2>${price(p)}${!p.soon && html`<p class="tax">Price includes tax</p>`}
    ${buyForm(p, { colour, uid: 'quick', chart: chartFor(ctx, p) })}
    <a class="link" href="${p.url}" data-full-link>See full details</a>
  </div>
  ${jsonScript('quick-data', productData(p))}
</div>`.s;
}

function reviewSection(ctx, p) {
  const list = ctx.db.get('reviews').filter((r) => r.productId === p.id && r.status === 'approved');
  const total = list.length;
  const counts = [5, 4, 3, 2, 1].map((n) => [n, list.filter((r) => r.stars === n).length]);
  return html`<section class="reviews block" id="reviews" data-reviews>
  <div class="block__head"><h2>Customer reviews</h2></div>
  <div class="reviews__top">
    ${total
      ? html`<div class="reviews__avg"><strong>${p.rating.avg.toFixed(1)}</strong>${stars(p.rating.avg)}<span>${total} ${total === 1 ? 'review' : 'reviews'}</span></div>
        <div class="reviews__bars">${counts.map(([n, c]) => html`<div><span>${n} star</span><i style="--w:${Math.round((c / total) * 100)}%"></i><span>${c}</span></div>`)}</div>`
      : html`<p class="reviews__none">No reviews yet. If you own this piece, tell others how it fits.</p>`}
    <button type="button" class="btn btn--line" data-open="review">Write a review</button>
  </div>
  ${total > 1 && html`<label class="sort"><span>Sort by</span><select data-review-sort><option value="new">Newest</option><option value="high">Highest rating</option><option value="low">Lowest rating</option></select></label>`}
  <div class="reviews__list" data-review-list>${list.map((r) => html`<article class="review" data-stars="${r.stars}" data-at="${r.at}">
    <header>${stars(r.stars)}<h3>${r.title}</h3></header><p>${r.body}</p>
    <footer>${r.name}${r.verified && html`<span class="badge">${icon('check')}Bought it here</span>`}<time datetime="${r.at}">${longDate(r.at)}</time></footer>
  </article>`)}</div>
</section>`;
}

export const field = ({ id, name = id, label, type = 'text', value = '', auto = '', mode = '', max = '', hint = '', required = true, cls = '' }) => html`<div class="field ${cls}">
  <label for="${id}">${label}${!required && html` <small>optional</small>`}</label>
  <input id="${id}" name="${name}" type="${type}" value="${value}" ${raw(auto ? `autocomplete="${auto}"` : '')} ${raw(mode ? `inputmode="${mode}"` : '')} ${raw(max ? `maxlength="${max}"` : '')} ${raw(required ? 'required' : '')} aria-describedby="${id}-msg">
  ${hint && html`<p class="field__hint">${hint}</p>`}<p class="field__error" id="${id}-msg" role="alert" hidden></p>
</div>`;

const area = ({ id, name = id, label, rows = 4, max = 1500 }) => html`<div class="field"><label for="${id}">${label}</label><textarea id="${id}" name="${name}" rows="${rows}" maxlength="${max}" required aria-describedby="${id}-msg"></textarea><p class="field__error" id="${id}-msg" role="alert" hidden></p></div>`;

/** Stands in for a real payment window. Only ever put on the page while the test gateway is in use. */
const testPay = (ctx) => ctx.gateway.ready && !ctx.gateway.live && html`<dialog class="modal" id="test-pay" aria-label="Test payment"><div class="modal__in"><div class="modal__head"><h2>Test payment</h2></div>
  <p>This stands in for your payment gateway while you try the shop. No money moves.</p><p class="test-pay__sum"><strong data-test-amount></strong></p>
  <div class="stack"><button type="button" class="btn btn--main btn--wide" data-test="success">Payment goes through</button><button type="button" class="btn btn--line btn--wide" data-test="fail">Payment is declined</button><button type="button" class="link link--center" data-test="cancel">Customer closes the window</button></div></div></dialog>`;

const modal = (id, title, inner) => html`<dialog class="modal" id="${id}" aria-label="${title}"><div class="modal__in"><div class="modal__head"><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon('close')}</button></div>${inner}</div></dialog>`;

export function productPage(ctx, p) {
  const s = ctx.settings;
  const colour = pickColour(p, ctx.query.get('color'));
  const all = listProducts(ctx.db);
  const groups = collectionList(ctx.db);
  const trail = pathTo(groups, groups.find((c) => c.rule === 'category' && p.categories.includes(c.handle)));
  const related = all.filter((x) => x.id !== p.id)
    .map((x) => ({ x, n: x.categories.filter((c) => p.categories.includes(c)).length * 3 + x.tags.filter((t) => p.tags.includes(t)).length }))
    .filter((r) => r.n > 0).sort((a, b) => b.n - a.n).slice(0, 10).map((r) => r.x);
  const { cod } = s.shipping;
  const dates = deliveryDates(s, 'standard', '');

  const body = html`<div class="wrap">
  ${crumbs([['Home', '/'], ...trail.map((c) => [c.title, c.url]), [p.title]])}
  <section class="pdp" data-product>
    ${gallery(p, colour)}
    <div class="pdp__info">
      <div class="pdp__title"><h1>${p.title}</h1>${heart(p)}</div>
      ${p.rating && html`<a class="pdp__rating" href="#reviews">${stars(p.rating.avg)}${p.rating.count} ${p.rating.count === 1 ? 'review' : 'reviews'}</a>`}
      ${price(p)}${!p.soon && html`<p class="tax">Price includes tax</p>`}
      ${buyForm(p, { colour, uid: 'main', chart: chartFor(ctx, p) })}
      <div class="pdp__links">
        <button type="button" class="link link--icon" data-open="ask">${icon('question')}Ask a question</button>
        <button type="button" class="link link--icon" data-share>${icon('share')}Share</button>
      </div>
      <ul class="facts">
        ${!p.soon && html`<li>${icon('truck')}<span><b>Arrives ${dates.label}</b>${Number(s.shipping.standard.fee) ? '' : 'Free standard delivery'}</span></li>`}
        ${cod.enabled && html`<li>${icon('cash')}<span><b>Cash on delivery</b>${Number(cod.maxOrder) ? `On orders up to ${rupees(cod.maxOrder * 100)}` : 'Pay when it arrives'}</span></li>`}
        <li>${icon('swap')}<span><b>${s.returns.days}-day exchange and return</b>${pageLink(s, 'refund-policy', 'Read the refund policy')}</span></li>
      </ul>
      <div class="folds">
        <details class="fold" open><summary>About this piece${icon('down')}</summary><div>${prose(p.description)}</div></details>
        ${p.details.length > 0 && html`<details class="fold" open><summary>Fabric and details${icon('down')}</summary><div><dl class="specs">${p.details.map((d) => html`<div><dt>${d.label}</dt><dd>${d.value}</dd></div>`)}</dl></div></details>`}
        <details class="fold"><summary>Delivery and returns${icon('down')}</summary><div><p>${fillText(s, 'Standard delivery takes {{standardDays}} days. {{shippingCost}}')}</p><p>${fillText(s, 'You can ask for an exchange or return within {{returnDays}} days of delivery.')}</p><p>${pageLink(s, 'shipping-policy', 'Shipping policy')}, ${pageLink(s, 'refund-policy', 'refund policy')}</p></div></details>
      </div>
    </div>
  </section>
  ${reviewSection(ctx, p)}
  ${related.length > 0 && html`<section class="block"><div class="block__head"><h2>You might also like</h2></div>${rail('Similar styles', related.map((x) => card(x)), { cls: 'rail--cards' })}</section>`}
  <section class="block" data-recent hidden><div class="block__head"><h2>Seen recently</h2></div>${rail('Seen recently', '', { cls: 'rail--cards' })}</section>
</div>
${!p.soon && html`<div class="bar" data-bar inert>
  <div class="wrap bar__in"><img src="${colour.images[0].src}" alt="" width="48" height="64" data-bar-img><div class="bar__text"><strong>${p.title}</strong><span data-bar-choice></span></div><span class="bar__price">${rupees(p.price)}</span><button type="button" class="btn btn--main" data-bar-add>Add to cart</button></div>
</div>`}`;

  const extra = html`
${jsonScript('product-data', productData(p))}
<dialog class="lightbox" id="lightbox" aria-label="Larger photos">
  <div class="lightbox__tools"><button type="button" class="icon-btn" data-lb="out" aria-label="Zoom out">${icon('minus')}</button><button type="button" class="icon-btn" data-lb="in" aria-label="Zoom in">${icon('plus')}</button><button type="button" class="icon-btn" data-close aria-label="Close">${icon('close')}</button></div>
  <div class="lightbox__stage" data-lb-stage><img alt="" data-lb-img draggable="false"></div>
  <button type="button" class="round lightbox__prev" data-lb="prev" aria-label="Previous photo">${icon('left')}</button><button type="button" class="round lightbox__next" data-lb="next" aria-label="Next photo">${icon('right')}</button>
  <p class="lightbox__count" data-lb-count aria-live="polite"></p>
</dialog>
${modal('ask', 'Ask a question', html`<form data-form="question" novalidate><input type="hidden" name="productId" value="${p.id}"><p class="muted">About ${p.title}. We reply by email or phone.</p>
  ${field({ id: 'ask-name', name: 'name', label: 'Your name', auto: 'name', max: 80 })}${field({ id: 'ask-email', name: 'email', label: 'Email', type: 'email', auto: 'email' })}${field({ id: 'ask-phone', name: 'phone', label: 'Phone', type: 'tel', auto: 'tel', required: false })}${area({ id: 'ask-msg', name: 'message', label: 'Your question' })}
  <button class="btn btn--main btn--wide">Send question</button></form>`)}
${modal('review', 'Write a review', html`<form data-form="review" novalidate><input type="hidden" name="productId" value="${p.id}">
  <fieldset class="rate"><legend>Your rating</legend><div class="rate__row">${[5, 4, 3, 2, 1].map((n) => html`<input type="radio" id="rate-${n}" name="stars" value="${n}" required><label for="rate-${n}"><span class="vh">${n} ${n === 1 ? 'star' : 'stars'}</span></label>`)}</div><p class="field__error" id="stars-msg" role="alert" hidden></p></fieldset>
  ${field({ id: 'rev-title', name: 'title', label: 'Headline', max: 80 })}${area({ id: 'rev-body', name: 'body', label: 'How does it look, feel and fit?' })}
  ${field({ id: 'rev-name', name: 'name', label: 'Name to show', auto: 'name', max: 60 })}${field({ id: 'rev-email', name: 'email', label: 'Email', type: 'email', auto: 'email', hint: 'We never show this. If it matches an order, your review gets a “Bought it here” badge.' })}
  <button class="btn btn--main btn--wide">Send review</button></form>`)}`;

  return layout(ctx, {
    title: p.title, description: p.description, path: p.url, image: colour.images[0].src, page: 'product', bar: !p.soon, body, extra,
    ld: [{
      '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.description, sku: p.id,
      image: colour.images.map((i) => (i.src.startsWith('/') ? ctx.origin + i.src : i.src)), brand: { '@type': 'Brand', name: p.details.find((d) => d.label === 'Brand')?.value || s.brand.name },
      ...(p.soon ? {} : { offers: { '@type': 'Offer', price: (p.price / 100).toFixed(2), priceCurrency: 'INR', url: ctx.origin + p.url, availability: `https://schema.org/${p.inStock ? 'InStock' : 'OutOfStock'}` } }),
      ...(p.rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating.avg.toFixed(1), reviewCount: p.rating.count } } : {}),
    }],
  });
}

/* ---------- Wishlist, cart, checkout ---------- */

export const wishlistPage = (ctx) => layout(ctx, {
  title: 'Wishlist', page: 'wishlist', noindex: true,
  body: html`<div class="wrap">${crumbs([['Home', '/'], ['Wishlist']])}<header class="listing__head"><h1>Wishlist</h1><p>Saved on this device. Tap the heart on any piece to add it here.</p></header>
  <div class="cards" data-cols="4" data-wishlist></div><div class="listing__empty" data-wish-empty hidden><h2>Nothing saved yet</h2><p>Tap the heart on anything you like and it will wait for you here.</p><a class="btn btn--main" href="/collections/all">Browse all clothing</a></div></div>`,
});

export const cartPage = (ctx) => layout(ctx, {
  title: 'Cart', page: 'cart', noindex: true,
  body: html`<div class="wrap">${crumbs([['Home', '/'], ['Cart']])}<header class="listing__head"><h1>Your cart</h1></header><div data-cart-page aria-live="polite"></div></div>`,
});

export function checkoutPage(ctx) {
  const c = ctx.customer;
  const a = c?.address || {};
  const g = ctx.gateway;
  const { cod } = ctx.settings.shipping;
  const ways = [
    g.ready && html`<label class="way"><input type="radio" name="payment" value="online" checked><span><b>${g.live ? 'Pay online' : 'Test payment'}</b><small>${g.label}</small></span></label>`,
    cod.enabled && html`<label class="way" data-cod-way><input type="radio" name="payment" value="cod" ${raw(g.ready ? '' : 'checked')}><span><b>Cash on delivery</b><small data-cod-note>${Number(cod.fee) ? `${rupees(cod.fee * 100)} handling charge` : 'Pay the courier when it arrives'}</small></span></label>`,
  ].filter(Boolean);
  return layout(ctx, {
    title: 'Checkout', page: 'checkout', noindex: true,
    body: html`<div class="wrap checkout" data-checkout-page>
  <h1>Checkout</h1>
  <p class="alert" data-checkout-error role="alert" hidden></p>
  <div class="checkout__grid">
    <form class="checkout__form" data-checkout-form novalidate>
      <section><div class="checkout__h"><h2>Contact</h2>${!c && html`<a class="link" href="/account?next=/checkout">Sign in</a>`}</div>
        <div class="fields">${field({ id: 'email', label: 'Email', type: 'email', auto: 'email', value: c?.email })}${field({ id: 'phone', label: 'Mobile number', type: 'tel', auto: 'tel', mode: 'tel', value: c?.phone, hint: 'The courier calls this number.' })}</div>
      </section>
      <section><h2>Delivery address</h2><div class="fields">
        ${field({ id: 'firstName', label: 'First name', auto: 'given-name', max: 50, value: a.firstName || c?.firstName })}${field({ id: 'lastName', label: 'Last name', auto: 'family-name', max: 50, value: a.lastName || c?.lastName })}
        ${field({ id: 'address1', label: 'House number and street', auto: 'address-line1', max: 140, value: a.address1, cls: 'field--wide' })}${field({ id: 'address2', label: 'Area or landmark', auto: 'address-line2', max: 140, value: a.address2, required: false, cls: 'field--wide' })}
        ${field({ id: 'pin', label: 'PIN code', auto: 'postal-code', mode: 'numeric', max: 6, value: a.pin })}${field({ id: 'city', label: 'City or town', auto: 'address-level2', max: 60, value: a.city })}
        <div class="field field--wide"><label for="state">State</label><select id="state" name="state" autocomplete="address-level1" required aria-describedby="state-msg"><option value="">Choose your state</option>${STATES.map((x) => html`<option ${raw(x === a.state ? 'selected' : '')}>${x}</option>`)}</select><p class="field__error" id="state-msg" role="alert" hidden></p></div>
      </div>${c && html`<label class="check check--plain"><input type="checkbox" name="saveAddress" checked><span>Save this address to my account</span></label>`}</section>
      <section><h2>Delivery speed</h2><div class="ways" data-shipping-ways></div></section>
      <section><h2>Payment</h2>${ways.length ? html`<div class="ways">${ways}</div>` : html`<p class="alert">No payment method is switched on yet. The shop owner can add one in the settings.</p>`}</section>
      <button class="btn btn--gold btn--wide btn--big" data-place ${raw(ways.length ? '' : 'disabled')}>${icon('lock')}<span data-place-label>Place order</span></button>
      <div class="checkout__small"><p>By ordering you accept our ${pageLink(ctx.settings, 'terms-and-conditions', 'terms and conditions', { newTab: true })} and ${pageLink(ctx.settings, 'refund-policy', 'refund policy', { newTab: true })}.</p>
        <ul class="policy-row" aria-label="Policies">${ctx.settings.pages.filter((p) => p.group === 'policy').map((p) => html`<li><a href="/pages/${p.handle}" target="_blank" rel="noopener">${p.title}</a></li>`)}</ul></div>
    </form>
    <aside class="summary" aria-label="Order summary"><details data-summary open><summary><span>Order summary</span><b data-summary-total></b>${icon('down')}</summary>
      <div data-summary-lines></div>
      <form class="summary__coupon" data-coupon-form novalidate><input aria-label="Coupon code" placeholder="Coupon code" autocomplete="off" autocapitalize="characters" maxlength="30"><button class="btn btn--line">Apply</button></form>
      <p class="field__error" data-coupon-error role="alert" hidden></p><div data-summary-totals aria-live="polite"></div>
    </details></aside>
  </div>
  <div class="checkout__empty" data-checkout-empty hidden><h2>Your cart is empty</h2><p>Add something you like, then come back here to order it.</p><a class="btn btn--main" href="/collections/all">Browse all clothing</a></div>
</div>`,
    extra: html`${jsonScript('checkout-data', { buttons: { online: g.live ? 'Pay' : 'Pay (test)', cod: 'Place order for' } })}${testPay(ctx)}`,
  });
}

/* ---------- Order confirmation and tracking ---------- */

const STEPS = ['placed', 'packed', 'shipped', 'delivered'];

export const totalsTable = (t) => html`<dl class="totals">
  <div><dt>Subtotal</dt><dd>${rupees(t.subtotal)}</dd></div>
  ${t.discount && html`<div class="totals__off"><dt>${t.discount.label}</dt><dd>−${rupees(t.discount.amount)}</dd></div>`}
  <div><dt>${t.shipping.label}</dt><dd>${t.shipping.amount ? rupees(t.shipping.amount) : 'Free'}</dd></div>
  ${t.codFee > 0 && html`<div><dt>Cash on delivery charge</dt><dd>${rupees(t.codFee)}</dd></div>`}
  <div class="totals__sum"><dt>Total</dt><dd>${rupees(t.total)}</dd></div>
</dl>`;

export const orderStatus = (o) => {
  if (!STEPS.includes(o.status)) return html`<p class="badge badge--plain">${STATUS[o.status]}</p>`;
  const at = STEPS.indexOf(o.status);
  return html`<ol class="steps">${STEPS.map((st, i) => {
    const hit = o.timeline.find((t) => t.status === st);
    return html`<li class="${i <= at ? 'is-done' : ''}" ${raw(i === at ? 'aria-current="step"' : '')}><b>${STATUS[st]}</b>${hit && html`<span>${longDate(hit.at)}</span>`}</li>`;
  })}</ol>
  ${o.tracking.number && html`<p>${o.tracking.courier || 'Courier'}, tracking number <b>${o.tracking.number}</b>${o.tracking.url && html`. <a href="${safeUrl(o.tracking.url)}" rel="noopener" target="_blank">Follow the parcel</a>`}</p>`}`;
};

const orderLines = (items) => html`<ul class="olines">${items.map((i) => html`<li><img src="${i.image}" alt="" width="60" height="80" loading="lazy"><div><a href="${i.url}">${i.title}</a><span>${i.colorName}, ${i.size}, quantity ${i.qty}</span></div><b>${rupees(i.total)}</b></li>`)}</ul>`;

export function orderPage(ctx, o) {
  const c = o.customer;
  const waiting = o.status === 'pending_payment';
  const dead = ['expired', 'cancelled'].includes(o.status);
  const heading = waiting ? 'Your payment isn’t finished' : o.status === 'expired' ? 'This order wasn’t paid for' : o.status === 'cancelled' ? 'This order was cancelled' : `Thank you, ${c.firstName}`;
  return layout(ctx, {
    title: `Order ${o.id}`, page: 'order', noindex: true,
    body: html`<div class="wrap order" data-order="${o.id}" data-key="${o.key}" data-fresh="${ctx.query.has('new') ? '1' : ''}" data-ok="${waiting || dead ? '' : '1'}">
  <header class="order__head"><p>Order ${o.id}</p><h1>${heading}</h1>
    <p>${waiting ? 'We’re holding your items for 30 minutes. Pay now to keep them.' : dead ? 'The items are back in the shop. You can order them again any time.' : html`We’ve saved your order and noted your email, ${c.email}. ${o.payment.method === 'cod' ? `Please keep ${rupees(o.totals.total)} ready for the courier.` : 'Your payment has been received.'}`}</p>
    ${waiting && html`<button type="button" class="btn btn--gold" data-pay-again>Pay ${rupees(o.totals.total)}</button><p class="field__error" data-pay-error role="alert" hidden></p>`}
    ${dead && html`<a class="btn btn--main" href="/collections/all">Keep shopping</a>`}
  </header>
  ${!waiting && !dead && html`<section>${orderStatus(o)}<p>Expected ${o.delivery.label}</p></section>`}
  <div class="order__grid"><section><h2>Items</h2>${orderLines(o.items)}</section>
  <section><h2>Summary</h2>${totalsTable(o.totals)}<h2>Delivering to</h2><p>${c.firstName} ${c.lastName}<br>${c.address1}${c.address2 && html`<br>${c.address2}`}<br>${c.city}, ${c.state} ${c.pin}<br>${c.phone}</p></section></div>
  <p><a class="btn btn--line" href="/collections/all">Keep shopping</a></p></div>`,
    extra: waiting && testPay(ctx),
  });
}

export const trackResult = (o) => html`<h2>Order ${o.id}</h2><p class="muted">Placed ${longDate(o.createdAt)}. Expected ${o.delivery.label}.</p>${orderStatus(o)}${orderLines(o.items)}`.s;

export const trackPage = (ctx) => layout(ctx, {
  title: 'Track order', page: 'track', noindex: true,
  body: html`<div class="wrap narrow">${crumbs([['Home', '/'], ['Track order']])}<h1>Track order</h1><p>Your order number starts with TB and is on your order page.</p>
  <form class="panel" data-form="track" novalidate>${field({ id: 'track-id', name: 'order', label: 'Order number', max: 12, value: ctx.query.get('order') })}${field({ id: 'track-who', name: 'contact', label: 'Email or mobile number used for the order', max: 120 })}<button class="btn btn--main">Find my order</button></form>
  <div data-track-result aria-live="polite"></div></div>`,
});

/* ---------- Account ---------- */

export function accountPage(ctx) {
  const c = ctx.customer;
  const next = safeUrl(ctx.query.get('next')).startsWith('/') ? ctx.query.get('next') : '/account';
  if (!c) {
    return layout(ctx, {
      title: 'Sign in', page: 'account', noindex: true,
      body: html`<div class="wrap narrow account" data-next="${next}"><h1>Your account</h1><p>See your orders and save your address. You can also order without an account.</p>
  <div class="seg" role="tablist"><button type="button" role="tab" aria-selected="true" aria-controls="pane-in" data-tab="in">Sign in</button><button type="button" role="tab" aria-selected="false" aria-controls="pane-up" data-tab="up">Create account</button></div>
  <form class="panel" id="pane-in" role="tabpanel" data-form="login" data-pane="in" novalidate>${field({ id: 'in-email', name: 'email', label: 'Email', type: 'email', auto: 'email' })}${field({ id: 'in-pass', name: 'password', label: 'Password', type: 'password', auto: 'current-password' })}<button class="btn btn--main btn--wide">Sign in</button><button type="button" class="link link--center" data-tab="forgot">Forgot your password?</button></form>
  <form class="panel" id="pane-up" role="tabpanel" data-form="register" data-pane="up" novalidate hidden><div class="fields">${field({ id: 'up-first', name: 'firstName', label: 'First name', auto: 'given-name', max: 50 })}${field({ id: 'up-last', name: 'lastName', label: 'Last name', auto: 'family-name', max: 50 })}</div>${field({ id: 'up-email', name: 'email', label: 'Email', type: 'email', auto: 'email' })}${field({ id: 'up-pass', name: 'password', label: 'Password', type: 'password', auto: 'new-password', hint: 'At least 8 characters.' })}<p class="muted">By creating an account you accept our ${pageLink(ctx.settings, 'terms-and-conditions', 'terms and conditions', { newTab: true })} and ${pageLink(ctx.settings, 'privacy-policy', 'privacy policy', { newTab: true })}.</p><button class="btn btn--main btn--wide">Create account</button></form>
  <form class="panel" data-form="forgot" data-pane="forgot" novalidate hidden><p>Enter your email. If it has an account, we’ll send a link to choose a new password.</p>${field({ id: 'fg-email', name: 'email', label: 'Email', type: 'email', auto: 'email' })}<button class="btn btn--main btn--wide">Send link</button></form></div>`,
    });
  }
  const orders = ctx.db.get('orders').filter((o) => o.customerId === c.id && o.status !== 'expired');
  const a = c.address || {};
  return layout(ctx, {
    title: 'Your account', page: 'account', noindex: true,
    body: html`<div class="wrap account"><div class="account__head"><div><h1>Hello, ${c.firstName}</h1><p>${c.email}</p></div><button type="button" class="btn btn--line" data-logout>Sign out</button></div>
  <div class="account__grid"><section><h2>Orders</h2>${orders.length
    ? html`<ul class="orders">${orders.map((o) => html`<li><a href="/order/${o.id}?key=${o.key}"><span><b>${o.id}</b>${longDate(o.createdAt)}</span><span>${o.items.reduce((n, i) => n + i.qty, 0)} items, ${rupees(o.totals.total)}</span><span class="badge badge--plain">${STATUS[o.status]}</span>${icon('right')}</a></li>`)}</ul>`
    : html`<p>You haven’t ordered yet. <a href="/collections/new-in">See what’s new</a></p>`}</section>
  <section><h2>Details and address</h2><form class="panel" data-form="profile" novalidate><div class="fields">${field({ id: 'pf-first', name: 'firstName', label: 'First name', value: c.firstName, auto: 'given-name' })}${field({ id: 'pf-last', name: 'lastName', label: 'Last name', value: c.lastName, auto: 'family-name' })}${field({ id: 'pf-phone', name: 'phone', label: 'Mobile number', type: 'tel', value: c.phone, required: false, auto: 'tel' })}${field({ id: 'pf-pin', name: 'pin', label: 'PIN code', value: a.pin, required: false, mode: 'numeric', max: 6, auto: 'postal-code' })}${field({ id: 'pf-a1', name: 'address1', label: 'House number and street', value: a.address1, required: false, cls: 'field--wide', auto: 'address-line1' })}${field({ id: 'pf-a2', name: 'address2', label: 'Area or landmark', value: a.address2, required: false, cls: 'field--wide', auto: 'address-line2' })}${field({ id: 'pf-city', name: 'city', label: 'City or town', value: a.city, required: false, auto: 'address-level2' })}
  <div class="field"><label for="pf-state">State <small>optional</small></label><select id="pf-state" name="state"><option value="">Choose your state</option>${STATES.map((x) => html`<option ${raw(x === a.state ? 'selected' : '')}>${x}</option>`)}</select></div></div><button class="btn btn--main">Save details</button></form></section></div></div>`,
  });
}

export const resetPage = (ctx, ok) => layout(ctx, {
  title: 'Choose a new password', page: 'account', noindex: true,
  body: html`<div class="wrap narrow"><h1>Choose a new password</h1>${ok
    ? html`<form class="panel" data-form="reset" novalidate><input type="hidden" name="token" value="${ctx.params.token}">${field({ id: 'rs-pass', name: 'password', label: 'New password', type: 'password', auto: 'new-password', hint: 'At least 8 characters.' })}<button class="btn btn--main">Save new password</button></form>`
    : html`<p>This link has expired or was already used.</p><a class="btn btn--main" href="/account">Ask for a new link</a>`}</div>`,
});

/* ---------- Text pages ---------- */

/** Tables that fill themselves in from the shop, so a policy page can never disagree with the checkout. */
const WIDGETS = {
  priceList(ctx) {
    const all = listProducts(ctx.db);
    // One row for each category shoppers know by name: T-shirts and Jeans, not Topwear or every kind of T-shirt.
    const groups = collectionList(ctx.db).filter((c) => c.rule === 'category' && !c.twin);
    const rows = groups.filter((c) => !c.parent).flatMap((c) => { const inside = childrenOf(groups, c.handle); return inside.length ? inside : [c]; }).map((c) => {
      const prices = all.filter((p) => !p.soon && inCollection(p, c)).map((p) => p.price);
      return { c, n: prices.length, low: Math.min(...prices), high: Math.max(...prices) };
    }).filter((r) => r.n > 0);
    if (!rows.length) return html`<p>Prices will show here as soon as the first pieces are in the shop.</p>`;
    return html`<div class="scroll-x"><table class="table"><thead><tr><th scope="col">Style</th><th scope="col">Pieces</th><th scope="col">Price</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><th scope="row"><a href="/collections/${r.c.handle}">${r.c.title}</a></th><td>${r.n}</td><td>${r.low === r.high ? rupees(r.low) : `${rupees(r.low)} to ${rupees(r.high)}`}</td></tr>`)}</tbody></table></div>`;
  },

  deliveryCharges(ctx) {
    const { standard, express, cod } = ctx.settings.shipping;
    const money = (n) => rupees(Math.round(Number(n) * 100));
    const days = (m) => (m.minDays === m.maxDays ? `${m.minDays} days` : `${m.minDays} to ${m.maxDays} days`);
    const rows = [
      [standard.label, days(standard), !Number(standard.fee) ? 'Free' : `${money(standard.fee)}${Number(standard.freeOver) ? `, free on orders of ${money(standard.freeOver)} or more` : ''}`],
      express.enabled && [express.label, days(express), Number(express.fee) ? money(express.fee) : 'Free'],
      cod.enabled && ['Cash on delivery', Number(cod.maxOrder) ? `Orders up to ${money(cod.maxOrder)}` : 'Any order', Number(cod.fee) ? `${money(cod.fee)} handling charge` : 'No extra charge'],
    ].filter(Boolean);
    return html`<div class="scroll-x"><table class="table"><thead><tr><th scope="col">Service</th><th scope="col">Time or limit</th><th scope="col">Charge</th></tr></thead>
      <tbody>${rows.map(([a, b, c]) => html`<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`)}</tbody></table></div>`;
  },

  contactCard(ctx) {
    const rows = contactRows(ctx.settings);
    return rows.length
      ? html`<dl class="specs">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`
      : html`<p>Write to us from our <a href="/contact">contact page</a> and we will reply.</p>`;
  },
};

const pageBody = (ctx, body) =>
  String(body)
    .split(/^\{\{(priceList|deliveryCharges|contactCard)\}\}[ \t]*$/m)
    .map((part, i) => (i % 2 ? WIDGETS[part](ctx) : prose(fillText(ctx.settings, part, ctx.gateway))));

export function textPage(ctx, pg) {
  const policies = pg.group === 'policy' ? ctx.settings.pages.filter((p) => p.group === 'policy') : [];
  return layout(ctx, {
    title: pg.title, path: `/pages/${pg.handle}`, page: 'text',
    body: html`<div class="wrap">${crumbs([['Home', '/'], [pg.title]])}<div class="doc ${policies.length > 1 ? '' : 'doc--single'}">
  ${policies.length > 1 && html`<nav class="doc__nav" aria-label="Policies"><ul>${policies.map((p) => html`<li><a href="/pages/${p.handle}" ${raw(p.handle === pg.handle ? 'aria-current="page"' : '')}>${p.title}</a></li>`)}</ul></nav>`}
  <article class="prose"><h1>${pg.title}</h1>${pg.group === 'policy' && pg.updated && html`<p class="muted">Last updated ${longDate(pg.updated)}</p>`}${pageBody(ctx, pg.body)}</article>
</div></div>`,
  });
}

/** Contact details the owner has filled in. Used on the contact page and at the end of each policy. */
function contactRows(settings) {
  const c = settings.contact;
  return [
    ['Business name', c.legalName],
    ['Phone', c.phone && html`<a href="tel:${c.phone.replace(/[^\d+]/g, '')}">${c.phone}</a>`],
    ['WhatsApp', c.whatsapp && html`<a href="https://wa.me/${c.whatsapp.replace(/\D/g, '')}" rel="noopener" target="_blank">${c.whatsapp}</a>`],
    ['Email', c.email && html`<a href="mailto:${c.email}">${c.email}</a>`],
    ['Hours', c.hours], ['Address', c.address], ['Grievance officer', c.grievanceOfficer], ['GSTIN', c.gstin],
  ].filter(([, v]) => v);
}

export function contactPage(ctx) {
  const rows = contactRows(ctx.settings);
  return layout(ctx, {
    title: 'Contact us', page: 'contact',
    body: html`<div class="wrap">${crumbs([['Home', '/'], ['Contact us']])}<div class="contact"><div><h1>Contact us</h1><p>Questions about size, delivery or an order? Write to us and include your order number if you have one.</p>${rows.length > 0 && html`<dl class="specs">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`}</div>
  <form class="panel" data-form="contact" novalidate>${field({ id: 'c-name', name: 'name', label: 'Your name', auto: 'name', max: 80 })}${field({ id: 'c-email', name: 'email', label: 'Email', type: 'email', auto: 'email' })}${field({ id: 'c-phone', name: 'phone', label: 'Phone', type: 'tel', auto: 'tel', required: false })}${area({ id: 'c-msg', name: 'message', label: 'Message' })}<p class="muted">We use these details only to reply to you. See our ${pageLink(ctx.settings, 'privacy-policy', 'privacy policy', { newTab: true })}.</p><button class="btn btn--main btn--wide">Send message</button></form></div></div>`,
  });
}

export const errorPage = (ctx, status, message) => layout(ctx, {
  title: status === 404 ? 'Page not found' : 'Something went wrong', page: 'plain', noindex: true,
  body: html`<div class="wrap narrow lost"><img src="/art/rack/lost.svg?w=900&h=460&t=2f22c9&items=shirt.check-6d202e_tee-ecebe8_jeans.denim-3b4c7c_hoodie-cf9a2e" alt="" width="900" height="460"><h1>${message}</h1><p>${status === 404 ? 'It may have sold out or moved.' : 'If it keeps happening, please contact us.'}</p><a class="btn btn--main" href="/collections/all">See all clothing</a></div>`,
});
