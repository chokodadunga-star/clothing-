import { applyFilters, childrenOf, collectionList, facets, findCollection, findProduct, inCollection, listProducts, pathTo, readFilters, searchProducts, sortProducts } from '../catalog.js';
import { buttonMark, productArt, rackArt, readLook } from '../art.js';
import { markPaid } from '../orders.js';
import { clampInt, HttpError, isHex, line, sameText, sha256 } from '../util.js';
import {
  accountPage, cartPage, checkoutPage, chipsFor, contactPage, gridItems, homePage, listingPage, orderPage, productPage,
  resetPage, textPage, trackPage, wishlistPage,
} from '../views/pages.js';
import { afterPayment } from './api.js';

const svg = (ctx, markup) => ctx.send(200, markup, 'image/svg+xml', { 'Cache-Control': 'public, max-age=86400' });
const colourOf = (v, fallback) => (isHex(`#${v}`) ? `#${v}` : fallback);

/** Sends either the whole page, or just the cards when the browser is filtering or loading more. */
function listing(ctx, view) {
  const filters = readFilters(ctx.query);
  if (!ctx.query.has('part')) return ctx.page(listingPage(ctx, { ...view, filters }));
  const fx = facets(view.base);
  const list = sortProducts(ctx.db, applyFilters(view.base, filters), filters.sort);
  const { cards, more } = gridItems(list, clampInt(ctx.query.get('page'), 1, 500, 1));
  return ctx.reply({ cards: cards.map((c) => c.s).join(''), more, total: list.length, chips: String(chipsFor(filters, fx)) });
}

const getOrder = (ctx) => {
  const order = ctx.db.get('orders').find((o) => o.id === ctx.params.id);
  if (!order || !sameText(order.key, ctx.query.get('key'))) throw new HttpError(404, 'We couldn’t find that order.');
  return order;
};

export const storeRoutes = [
  ['GET', '/', (ctx) => ctx.page(homePage(ctx))],

  ['GET', '/collections', (ctx) => ctx.go('/collections/all')],
  ['GET', '/collections/:handle', (ctx) => {
    const c = findCollection(ctx.db, ctx.params.handle);
    if (!c) throw new HttpError(404, 'We couldn’t find that collection.');
    const all = collectionList(ctx.db);
    const inside = childrenOf(all, c.handle);
    const trail = pathTo(all, all.find((x) => x.handle === c.handle));
    const above = trail.at(-2);
    listing(ctx, {
      base: listProducts(ctx.db).filter((p) => inCollection(p, c)),
      title: c.title, description: c.description, path: c.url, trail: trail.slice(0, -1),
      // Quick links to the categories inside this one, or to its neighbours when there are none.
      nearby: inside.length ? inside : above ? [{ ...above, title: `All ${above.title}` }, ...childrenOf(all, above.handle)] : [],
    });
  }],

  ['GET', '/search', (ctx) => {
    const q = line(ctx.query.get('q'), 80);
    const base = searchProducts(ctx.db, q);
    listing(ctx, {
      base, query: q, path: '/search',
      title: q ? `Results for “${q}”` : 'Search',
      description: '',
      suggestions: base.length ? [] : listProducts(ctx.db).filter((p) => p.tags.includes('best')).slice(0, 10),
    });
  }],

  ['GET', '/products/:handle', (ctx) => {
    const p = findProduct(ctx.db, ctx.params.handle);
    if (!p) throw new HttpError(404, 'We couldn’t find that piece.');
    ctx.page(productPage(ctx, p));
  }],

  ['GET', '/wishlist', (ctx) => ctx.page(wishlistPage(ctx))],
  ['GET', '/cart', (ctx) => ctx.page(cartPage(ctx))],
  ['GET', '/checkout', (ctx) => ctx.page(checkoutPage(ctx))],
  ['GET', '/order/:id', (ctx) => ctx.page(orderPage(ctx, getOrder(ctx)))],
  ['GET', '/track', (ctx) => ctx.page(trackPage(ctx))],
  ['GET', '/account', (ctx) => ctx.page(accountPage(ctx))],
  ['GET', '/account/reset/:token', (ctx) => {
    const r = ctx.db.get('resets')[sha256(ctx.params.token)];
    ctx.page(resetPage(ctx, Boolean(r && r.expires > Date.now())));
  }],
  ['GET', '/contact', (ctx) => ctx.page(contactPage(ctx))],
  ['GET', '/pages/:handle', (ctx) => {
    const pg = ctx.settings.pages.find((p) => p.handle === ctx.params.handle);
    if (!pg) throw new HttpError(404, 'We couldn’t find that page.');
    ctx.page(textPage(ctx, pg));
  }],

  /* Redirect-style gateways send the customer back here, by GET or POST. */
  ['GET', '/payment/return/:id', (ctx) => comeBack(ctx, Object.fromEntries(ctx.query))],
  ['POST', '/payment/return/:id', async (ctx) => {
    const body = (await ctx.raw()).toString('utf8');
    const isJson = /json/i.test(ctx.req.headers['content-type'] || '');
    let posted = {};
    try { posted = isJson ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body)); } catch { /* treated as empty */ }
    await comeBack(ctx, { ...Object.fromEntries(ctx.query), ...posted });
  }, { external: true }],

  ['POST', '/payment/webhook', async (ctx) => {
    const event = await ctx.gateway.readWebhook?.({ rawBody: await ctx.raw(1_000_000), headers: ctx.req.headers });
    if (!event?.ok) throw new HttpError(400, 'Signature not accepted.');
    if (event.paid) {
      const order = ctx.db.get('orders').find((o) => event.ref && o.payment.refs.includes(event.ref));
      if (order && Number(event.amount) === order.totals.total) {
        if (markPaid(ctx.db, order, { paymentId: event.paymentId, gateway: ctx.gateway.id }).changed) afterPayment(ctx, order);
      } else if (order) {
        console.error(`Payment amount does not match order ${order.id}`);
      }
    }
    ctx.reply({ ok: true });
  }, { external: true }],

  /* Drawings that fill the photo slots */
  ['GET', '/mark.svg', (ctx) => svg(ctx, buttonMark({ letter: (ctx.settings.brand.name[0] || 'T').toUpperCase() }))],
  ['GET', '/art/product/:seed.svg', (ctx) => svg(ctx, productArt({
    seed: ctx.params.seed, garment: ctx.query.get('g'), hex: colourOf(ctx.query.get('c'), '#25335f'), shot: clampInt(ctx.query.get('shot'), 1, 9, 1), label: line(ctx.query.get('label'), 40),
  }))],
  ['GET', '/art/rack/:seed.svg', (ctx) => svg(ctx, rackArt({
    seed: ctx.params.seed,
    tint: colourOf(ctx.query.get('t'), '#2f22c9'),
    items: (ctx.query.get('items') || '').split('_').slice(0, 8).map((x) => x.split('-')).filter((x) => isHex(`#${x[1]}`)).map(([g, c]) => ({ ...readLook(g), hex: `#${c}` })),
    w: clampInt(ctx.query.get('w'), 200, 2400, 1200), h: clampInt(ctx.query.get('h'), 200, 1800, 900),
  }))],

  /* For search engines */
  ['GET', '/robots.txt', (ctx) => ctx.send(200, `User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /cart\nDisallow: /checkout\nDisallow: /account\nDisallow: /order/\nSitemap: ${ctx.origin}/sitemap.xml\n`, 'text/plain; charset=utf-8')],
  ['GET', '/sitemap.xml', (ctx) => {
    const urls = ['/', '/contact', ...collectionList(ctx.db).map((c) => c.url), ...listProducts(ctx.db).map((p) => p.url), ...ctx.settings.pages.map((p) => `/pages/${p.handle}`)];
    const xml = urls.map((u) => `<url><loc>${(ctx.origin + u).replace(/&/g, '&amp;')}</loc></url>`).join('');
    ctx.send(200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xml}</urlset>`, 'application/xml');
  }],
];

async function comeBack(ctx, payload) {
  const order = ctx.db.get('orders').find((o) => o.id === ctx.params.id);
  if (!order || !sameText(order.key, ctx.query.get('key'))) throw new HttpError(404, 'We couldn’t find that order.');
  const { key, ...rest } = payload;
  const result = await ctx.gateway.confirmPayment({ order, payload: rest });
  if (result.paid && markPaid(ctx.db, order, { paymentId: result.paymentId, gateway: ctx.gateway.id }).changed) afterPayment(ctx, order);
  ctx.go(`/order/${order.id}?key=${order.key}&new=1`);
}
