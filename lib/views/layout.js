import { esc, html, jsonScript, raw, safeUrl } from '../util.js';
import { markUrl } from '../art.js';
import { collectionList, menuTree } from '../catalog.js';
import { STATES } from '../india.js';
import { icon, pageLink, sprite } from './components.js';

const FONTS = 'https://fonts.googleapis.com/css2?family=Anek+Latin:wdth,wght@75..125,300..800&display=swap';

export const mark = (settings) =>
  settings.brand.logo
    ? html`<img class="mark__logo" src="${safeUrl(settings.brand.logo)}" alt="${settings.brand.name}" height="40">`
    : html`<img class="mark__button" src="${markUrl(settings.brand.name)}" alt="" width="38" height="38"><span class="mark__name">${settings.brand.name}</span>`;

const closeBtn = html`<button type="button" class="icon-btn" data-close aria-label="Close">${icon('close')}</button>`;

/** One item in the top menu, with its dropdown when it leads to a category that has others inside. */
function navItem(m, i, here) {
  const top = html`<a href="${safeUrl(m.link, '/')}" ${raw(here === m.link ? 'aria-current="page"' : '')}>${m.label}</a>`;
  if (!m.groups.length) return html`<li class="nav__item">${top}</li>`;
  const all = html`<a class="drop__all" href="${safeUrl(m.link, '/')}" aria-label="View all ${m.label}">View All</a>`;
  const body = m.wide
    ? html`<div class="drop__cols">${m.groups.map((g) => html`<div><a class="drop__head" href="${g.url}">${g.title}</a>${g.links.length > 0 && html`<ul>${g.links.map((l) => html`<li><a href="${l.url}">${l.title}</a></li>`)}</ul>`}<a class="drop__all" href="${g.url}" aria-label="View all ${g.title}">View All</a></div>`)}</div>`
    : html`<ul class="drop__list" style="--rows:${Math.ceil(m.groups.length / 2)}">${m.groups.map((g) => html`<li><a href="${g.url}">${g.title}</a></li>`)}</ul>`;
  return html`<li class="nav__item" data-drop>${top}<button type="button" class="nav__more" aria-expanded="false" aria-controls="drop-${i}" aria-label="Show ${m.label} menu">${icon('down')}</button>
    <div class="drop ${m.wide ? 'drop--wide' : ''}" id="drop-${i}">${body}${!m.wide && all}</div></li>`;
}

/** The same menu for phones, where each part folds open. */
function foldItem(m) {
  if (!m.groups.length) return html`<li><a href="${safeUrl(m.link, '/')}">${m.label}${icon('right')}</a></li>`;
  return html`<li><details class="menu__fold" name="menu"><summary>${m.label}${icon('down')}</summary><ul>
    ${m.groups.map((g) => g.links.length
      ? html`<li><details class="menu__fold"><summary>${g.title}${icon('down')}</summary><ul>${g.links.map((l) => html`<li><a href="${l.url}">${l.title}</a></li>`)}<li><a href="${g.url}"><b>View All</b></a></li></ul></details></li>`
      : html`<li><a href="${g.url}">${g.title}</a></li>`)}
    <li><a href="${safeUrl(m.link, '/')}"><b>All ${m.label}</b></a></li></ul></details></li>`;
}

function menuDrawer(ctx) {
  const s = ctx.settings;
  const social = Object.entries(s.social).filter(([, v]) => safeUrl(v));
  return html`<dialog class="drawer drawer--left" id="menu" aria-label="Menu">
  <div class="drawer__in">
    <div class="drawer__head"><a class="mark" href="/">${mark(s)}</a><button type="button" class="icon-btn" data-close aria-label="Close" autofocus>${icon('close')}</button></div>
    <div class="drawer__body">
      <nav aria-label="Menu"><ul class="menu">${menuTree(ctx.db).map(foldItem)}</ul></nav>
      <ul class="menu menu--small">
        <li><a href="/account">${ctx.customer ? `Hello, ${ctx.customer.firstName}` : 'Sign in or create account'}</a></li>
        <li><a href="/wishlist">Wishlist</a></li>
        <li><a href="/track">Track order</a></li>
        <li><a href="/contact">Contact us</a></li>
        ${social.map(([k, v]) => html`<li><a href="${safeUrl(v)}" rel="noopener" target="_blank">${k[0].toUpperCase() + k.slice(1)}</a></li>`)}
      </ul>
    </div>
  </div>
</dialog>`;
}

function searchPanel(ctx) {
  const s = ctx.settings;
  const all = collectionList(ctx.db);
  const popular = s.home.categories.map((h) => all.find((c) => c.handle === h)).filter(Boolean);
  return html`<dialog class="finder" id="search" aria-label="Search">
  <div class="finder__in">
    <form class="finder__form" action="/search" role="search" data-search-form>
      ${icon('search')}
      <input type="search" name="q" placeholder="Search for a style, colour or fabric" aria-label="Search the shop" autocomplete="off" data-search-input autofocus>
      ${closeBtn}
    </form>
    <div class="finder__body" data-search-results>
      <h2 class="finder__label">Popular</h2>
      <ul class="chips">${popular.map((c) => html`<li><a class="chip" href="${c.url}">${c.title}</a></li>`)}</ul>
    </div>
  </div>
</dialog>`;
}

const cartDrawer = () => html`<dialog class="drawer drawer--right" id="cart" aria-label="Cart">
  <div class="drawer__in">
    <div class="drawer__head"><h2>Your cart</h2>${closeBtn}</div>
    <div class="drawer__body" data-cart-body></div>
    <div class="drawer__foot" data-cart-foot hidden>
      <div class="cart-tools">
        <button type="button" data-cart-tool="note" aria-expanded="false">${icon('note')}Note</button>
        <button type="button" data-cart-tool="delivery" aria-expanded="false">${icon('truck')}Delivery</button>
        <button type="button" data-cart-tool="coupon" aria-expanded="false">${icon('tag')}Coupon</button>
      </div>
      <form class="cart-panel" data-cart-panel="note" hidden>
        <label for="cart-note">Note for your order</label>
        <textarea id="cart-note" rows="3" maxlength="500" placeholder="Gift message, landmark or anything we should know"></textarea>
        <button class="btn btn--small">Save note</button>
      </form>
      <form class="cart-panel" data-cart-panel="delivery" hidden novalidate>
        <label for="cart-pin">PIN code</label>
        <div class="cart-panel__row">
          <input id="cart-pin" inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="6 digits">
          <select id="cart-state" aria-label="State"><option value="">State</option>${STATES.map((x) => html`<option>${x}</option>`)}</select>
        </div>
        <button class="btn btn--small">Check delivery</button>
        <div data-delivery-result aria-live="polite"></div>
      </form>
      <form class="cart-panel" data-cart-panel="coupon" hidden novalidate>
        <label for="cart-coupon">Coupon code</label>
        <div class="cart-panel__row">
          <input id="cart-coupon" autocomplete="off" autocapitalize="characters" maxlength="30">
          <button class="btn btn--small">Apply</button>
        </div>
        <p class="field__error" data-coupon-error role="alert" hidden></p>
      </form>
      <div data-cart-totals></div>
      <a class="btn btn--gold btn--wide" href="/checkout" data-checkout>${icon('lock')}Check out</a>
      <a class="link link--center" href="/cart">See full cart</a>
    </div>
  </div>
</dialog>`;

function sizeGuide(settings) {
  const g = settings.sizeGuide;
  return html`<dialog class="modal" id="size-guide" aria-label="Size guide">
  <div class="modal__in">
    <div class="modal__head"><h2>Size guide</h2>${closeBtn}</div>
    <p>${g.note}</p>
    <div class="sizes__bar">
      ${g.tables.length > 1 && html`<div class="seg" role="group" aria-label="Type of clothing">${g.tables.map((t, i) => html`<button type="button" data-chart-tab="${i}" aria-pressed="${String(!i)}">${t.title}</button>`)}</div>`}
      <div class="seg" role="group" aria-label="Units"><button type="button" data-unit="in" aria-pressed="true">Inches</button><button type="button" data-unit="cm" aria-pressed="false">Centimetres</button></div>
    </div>
    ${g.tables.map((t, i) => html`<div class="scroll-x" data-chart-table="${i}" ${raw(i ? 'hidden' : '')}><table class="sizes">
      <caption class="vh">${t.title} sizes</caption><thead><tr><th scope="col">Size</th>${t.columns.map((c) => html`<th scope="col">${c}</th>`)}</tr></thead>
      <tbody>${t.rows.map((r) => html`<tr><th scope="row">${r.size}</th>${t.columns.map((_, k) => html`<td data-in="${r.values[k]}">${r.values[k]}</td>`)}</tr>`)}</tbody>
    </table></div>`)}
    <h3>How to measure</h3>
    <ul class="ticks">
      <li>Chest: around the fullest part, with the tape under your arms.</li>
      <li>Shoulder: across your back, from one shoulder edge to the other.</li>
      <li>Waist: where you normally wear your trousers.</li>
      <li>Hip: around the widest part, with your feet together.</li>
    </ul>
  </div>
</dialog>`;
}

function footer(ctx) {
  const s = ctx.settings;
  const c = s.contact;
  const social = Object.entries(s.social).filter(([, v]) => safeUrl(v));
  const pays = [ctx.gateway.ready && ctx.gateway.live && ctx.gateway.label, s.shipping.cod.enabled && 'cash on delivery'].filter(Boolean);
  return html`<footer class="foot">
  <div class="wrap foot__grid">
    <div class="foot__news">
      <h2>${s.offers.newsletterCoupon ? 'Get a welcome code' : 'Hear about new drops'}</h2>
      <p>${s.offers.newsletterCoupon ? 'Join the list and we’ll show you a discount code for your first order.' : 'One short email when new styles arrive.'}</p>
      <form class="news" data-news novalidate>
        <input type="email" name="email" placeholder="Your email" aria-label="Your email" autocomplete="email" required>
        <button class="btn btn--gold">Join</button>
        <p class="news__msg" role="status" data-news-msg></p>
        <p class="news__small">You can leave the list at any time. See our ${pageLink(s, 'privacy-policy', 'privacy policy')}.</p>
      </form>
    </div>
    <nav aria-label="Shop links"><h2>Shop</h2><ul>${s.menu.slice(0, 7).map((m) => html`<li><a href="${safeUrl(m.link, '/')}">${m.label}</a></li>`)}<li><a href="/collections/all">All Clothing</a></li></ul></nav>
    <nav aria-label="Policies"><h2>Policies</h2><ul>${s.pages.filter((p) => p.group === 'policy').map((p) => html`<li><a href="/pages/${p.handle}">${p.title}</a></li>`)}</ul></nav>
    <nav aria-label="Help links"><h2>Help</h2><ul>
      ${s.pages.filter((p) => p.group === 'help').map((p) => html`<li><a href="/pages/${p.handle}">${p.title}</a></li>`)}
      <li><a href="/contact">Contact us</a></li><li><a href="/track">Track order</a></li>
    </ul></nav>
    <div><h2>Reach us</h2><ul>
      ${c.phone && html`<li><a href="tel:${c.phone.replace(/[^\d+]/g, '')}">${c.phone}</a></li>`}
      ${c.whatsapp && html`<li><a href="https://wa.me/${c.whatsapp.replace(/\D/g, '')}" rel="noopener" target="_blank">WhatsApp</a></li>`}
      ${c.email && html`<li><a href="mailto:${c.email}">${c.email}</a></li>`}
      ${c.hours && html`<li>${c.hours}</li>`}
      ${c.address && html`<li class="foot__addr">${c.address}</li>`}
      ${!c.phone && !c.email && html`<li><a href="/contact">Send us a message</a></li>`}
      ${social.map(([k, v]) => html`<li><a href="${safeUrl(v)}" rel="noopener" target="_blank">${k[0].toUpperCase() + k.slice(1)}</a></li>`)}
    </ul></div>
  </div>
  <div class="wrap foot__end">
    <p>© ${new Date().getFullYear()} ${c.legalName || s.brand.name}${c.gstin && `, GSTIN ${c.gstin}`}</p>
    ${pays.length > 0 && html`<p>We accept ${pays.join(', plus ')}</p>`}
  </div>
</footer>`;
}

/** The frame around every shop page. */
export function layout(ctx, o) {
  const s = ctx.settings;
  const title = o.home ? `${s.brand.name}: ${s.brand.tagline}` : `${o.title} | ${s.brand.name}`;
  const description = (o.description || s.brand.description).slice(0, 160);
  const canonical = `${ctx.origin}${o.path || ctx.url.pathname}`;
  const here = ctx.url.pathname;
  const tabs = [
    ['/', 'home', 'Home'], ['/collections/all', 'grid', 'Shop'], ['#search', 'search', 'Search'], ['/wishlist', 'heart', 'Wishlist'], ['#cart', 'bag', 'Cart'],
  ];
  return `<!doctype html>${html`<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
${o.noindex ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${canonical}">`}
<meta property="og:site_name" content="${s.brand.name}"><meta property="og:title" content="${o.title || title}">
<meta property="og:description" content="${description}"><meta property="og:url" content="${canonical}">
${o.image && html`<meta property="og:image" content="${/^https?:/.test(o.image) ? o.image : ctx.origin + o.image}">`}
<meta name="theme-color" content="#2f22c9">
<link rel="icon" href="${markUrl(s.brand.name)}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${raw(esc(FONTS))}">
<link rel="stylesheet" href="${ctx.app.asset('/css/store.css')}">
<script type="module" src="${ctx.app.asset('/js/main.js')}"></script>
${(o.ld || []).map((d) => raw(`<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`))}
</head>
<body data-page="${o.page || 'plain'}" class="${o.bar ? 'has-bar' : ''}">
${sprite}
<a class="skip" href="#main">Skip to content</a>
${s.announcements.length > 0 && html`<div class="valance" data-valance>
  <button type="button" class="valance__btn" data-valance-step="-1" aria-label="Previous message">${icon('left')}</button>
  <div class="valance__list">${s.announcements.map((a, i) => html`<p class="${i ? '' : 'is-on'}">${a}</p>`)}</div>
  <button type="button" class="valance__btn" data-valance-step="1" aria-label="Next message">${icon('right')}</button>
</div>`}
<header class="top" data-top>
  <div class="top__main"><div class="wrap top__row">
    <button type="button" class="icon-btn top__menu" data-open="menu" aria-label="Open menu">${icon('menu')}</button>
    <a class="mark" href="/" aria-label="${s.brand.name}, home">${mark(s)}</a>
    <button type="button" class="top__search" data-open="search">${icon('search')}<span>Search for a style, colour or fabric</span></button>
    <div class="top__tools">
      <button type="button" class="icon-btn top__find" data-open="search" aria-label="Search">${icon('search')}</button>
      <a class="icon-btn top__user" href="/account" aria-label="Account">${icon('user')}</a>
      <a class="icon-btn top__wish" href="/wishlist" aria-label="Wishlist">${icon('heart')}<span class="count" data-wish-count hidden></span></a>
      <button type="button" class="icon-btn" data-open="cart" aria-label="Open cart">${icon('bag')}<span class="count" data-cart-count hidden></span></button>
    </div>
  </div></div>
  <nav class="nav" aria-label="Shop"><div class="wrap"><ul>${menuTree(ctx.db).map((m, i) => navItem(m, i, here))}</ul></div></nav>
</header>
<main id="main" tabindex="-1">${o.body}</main>
${footer(ctx)}
<nav class="tabs" aria-label="Quick links">${tabs.map(([to, ic, label]) =>
    to[0] === '#'
      ? html`<button type="button" data-open="${to.slice(1)}">${icon(ic)}<span>${label}</span>${ic === 'bag' && html`<span class="count" data-cart-count hidden></span>`}</button>`
      : html`<a href="${to}" ${raw(here === to ? 'aria-current="page"' : '')}>${icon(ic)}<span>${label}</span>${ic === 'heart' && html`<span class="count" data-wish-count hidden></span>`}</a>`,
  )}</nav>
<button type="button" class="to-top" data-top-btn aria-label="Back to top" hidden>${icon('up')}</button>
${menuDrawer(ctx)}${searchPanel(ctx)}${cartDrawer()}${sizeGuide(s)}
<dialog class="modal modal--wide" id="quick" aria-label="Quick view"><div class="modal__in" data-quick-body></div></dialog>
<div class="toast" data-toast role="status" aria-live="polite"></div>
${o.extra}
${jsonScript('shop', { signedIn: Boolean(ctx.customer), brand: s.brand.name })}
</body></html>`}`;
}
