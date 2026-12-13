import { esc, html, raw } from '../util.js';
import { markUrl } from '../art.js';
import { icon, sprite } from './components.js';

const FONTS = 'https://fonts.googleapis.com/css2?family=Anek+Latin:wdth,wght@75..125,300..800&display=swap';

const frame = (ctx, title, body, script) => `<!doctype html>${html`<html lang="en-IN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title} | ${ctx.settings.brand.name}</title><link rel="icon" href="${markUrl(ctx.settings.brand.name)}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${raw(esc(FONTS))}">
<link rel="stylesheet" href="${ctx.app.asset('/css/admin.css')}"><script type="module" src="${ctx.app.asset(script)}"></script></head>
<body>${sprite}${body}</body></html>`}`;

/** First-time password page and sign-in page. */
export const adminGate = (ctx, { mode, needCode = false }) =>
  frame(ctx, 'Shop admin', html`<main class="gate"><img src="${markUrl(ctx.settings.brand.name)}" alt="" width="64" height="64">
  <h1>${mode === 'setup' ? 'Choose your admin password' : 'Shop admin'}</h1>
  <p>${mode === 'setup' ? 'This password protects your products, prices and orders. Keep it somewhere safe.' : 'Sign in to manage your products and orders.'}</p>
  <form data-gate="${mode}" novalidate>
    ${needCode && html`<label for="code">Setup code</label><input id="code" name="code" autocomplete="off" required><p class="hint">Printed in the window where the shop was started.</p>`}
    <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="${mode === 'setup' ? 'new-password' : 'current-password'}" required autofocus>
    ${mode === 'setup' && html`<p class="hint">At least 8 characters.</p>`}
    <p class="bad" role="alert" data-gate-error hidden></p><button class="btn">${mode === 'setup' ? 'Save password and open admin' : 'Sign in'}</button>
  </form><a href="/">Back to the shop</a></main>`, '/js/admin-gate.js');

const VIEWS = [
  ['start', 'home', 'Start here'], ['products', 'grid', 'Products'], ['orders', 'bag', 'Orders'], ['messages', 'mail', 'Messages'], ['reviews', 'heart', 'Reviews'],
  ['front', 'note', 'Home page'], ['offers', 'tag', 'Offers'], ['delivery', 'truck', 'Delivery'], ['details', 'user', 'Shop details'], ['pages', 'list', 'Pages'],
];

export const adminShell = (ctx) =>
  frame(ctx, 'Shop admin', html`<div class="app"><header class="side"><a class="side__mark" href="#start"><img src="${markUrl(ctx.settings.brand.name)}" alt="" width="34" height="34">${ctx.settings.brand.name}</a>
  <nav aria-label="Admin"><ul>${VIEWS.map(([id, ic, label]) => html`<li><a href="#${id}" data-nav="${id}">${icon(ic === 'list' ? 'menu' : ic)}<span>${label}</span><b class="dot" data-dot="${id}" hidden></b></a></li>`)}</ul></nav>
  <div class="side__end"><a href="/" target="_blank" rel="noopener">View shop</a><button type="button" data-signout>Sign out</button></div></header>
  <main class="main" id="main" tabindex="-1" aria-live="off"><p>Loading…</p></main></div>
  <div class="note" role="status" aria-live="polite" data-note></div>
  <dialog class="ask" data-ask><h2 data-ask-title></h2><p data-ask-text></p><div><button type="button" class="btn btn--plain" data-no>Keep it</button><button type="button" class="btn btn--red" data-yes></button></div></dialog>`, '/js/admin.js');
