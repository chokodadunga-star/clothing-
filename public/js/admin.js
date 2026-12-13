/* Shop admin. Everything typed by shoppers is added as text, never as HTML. */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const main = $('#main');
let D = null;

/* ---------- Building blocks ---------- */

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return el;
}

const icon = (name) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', 'i');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
};

const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const paise = (n) => money(n / 100);
const when = (d) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(d));

let noteTimer;
function note(message, bad = false) {
  const el = $('[data-note]');
  el.textContent = message;
  el.className = `note is-on ${bad ? 'is-bad' : ''}`;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => el.classList.remove('is-on'), bad ? 6000 : 2600);
}

async function api(path, body, raw = false) {
  const res = await fetch(`/api/admin/${path}`, body === undefined ? {} : {
    method: 'POST', headers: raw ? { 'Content-Type': 'application/octet-stream' } : { 'Content-Type': 'application/json' }, body: raw ? body : JSON.stringify(body),
  }).catch(() => { throw new Error('The shop isn’t answering. Check that it is still running.'); });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { location.reload(); throw new Error('Please sign in again.'); }
  if (!res.ok) throw Object.assign(new Error(data.error || 'That didn’t work.'), data);
  return data;
}

/** "Are you sure?" for things that can't be undone. */
const ask = (title, message, yes) => new Promise((done) => {
  const d = $('[data-ask]');
  $('[data-ask-title]', d).textContent = title;
  $('[data-ask-text]', d).textContent = message;
  $('[data-yes]', d).textContent = yes;
  const end = (v) => { d.close(); done(v); };
  $('[data-yes]', d).onclick = () => end(true);
  $('[data-no]', d).onclick = () => end(false);
  d.oncancel = () => done(false);
  d.showModal();
  $('[data-no]', d).focus();
});

const head = (title, text, ...actions) => h('div', { class: 'head' }, h('div', {}, h('h1', {}, title), text && h('p', {}, text)), actions.length > 0 && h('div', { class: 'head__do' }, actions));
const empty = (text) => h('p', { class: 'none' }, text);

/* ---------- Photos: shrunk in the browser so the shop stays fast, and location data is dropped ---------- */

async function shrink(file, max) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error(`${file.name} can’t be read. Save it as a JPG and try again.`); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const to = (type) => new Promise((r) => { c.toBlob(r, type, 0.87); });
  const webp = await to('image/webp');
  return webp?.type === 'image/webp' ? webp : to(file.type === 'image/png' ? 'image/png' : 'image/jpeg');
}
const upload = async (file, max = 1800) => (await api('upload', await shrink(file, max), true)).url;

function photoGrid(images, onChange) {
  const box = h('div', { class: 'photos' });
  let from = null;
  const draw = () => {
    box.replaceChildren(
      ...images.map((src, i) => h('figure', {
        draggable: 'true',
        ondragstart: (e) => { from = i; e.dataTransfer.effectAllowed = 'move'; },
        ondragover: (e) => { if (from !== null) e.preventDefault(); },
        ondrop: (e) => { if (from === null) return; e.preventDefault(); e.stopPropagation(); images.splice(i, 0, ...images.splice(from, 1)); from = null; changed(); },
        ondragend: () => { from = null; },
      },
      h('img', { src, alt: `Photo ${i + 1}` }), i === 0 && h('figcaption', {}, 'Main photo'),
      h('div', { class: 'photos__do' },
        h('button', { type: 'button', 'aria-label': `Move photo ${i + 1} left`, disabled: i === 0, onclick: () => { images.splice(i - 1, 0, ...images.splice(i, 1)); changed(); } }, icon('left')),
        h('button', { type: 'button', 'aria-label': `Move photo ${i + 1} right`, disabled: i === images.length - 1, onclick: () => { images.splice(i + 1, 0, ...images.splice(i, 1)); changed(); } }, icon('right')),
        h('button', { type: 'button', 'aria-label': `Remove photo ${i + 1}`, onclick: () => { images.splice(i, 1); changed(); } }, icon('trash'))))),
      drop,
    );
  };
  const changed = () => { draw(); onChange(); };
  const take = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) return;
    drop.classList.add('is-busy');
    for (const [i, f] of list.entries()) {
      label.textContent = `Adding ${i + 1} of ${list.length}`;
      try { images.push(await upload(f)); } catch (err) { note(err.message, true); }
    }
    drop.classList.remove('is-busy');
    label.textContent = 'Add photos';
    changed();
  };
  const label = h('b', {}, 'Add photos');
  const drop = h('label', {
    class: 'drop',
    ondragover: (e) => { if (from === null) { e.preventDefault(); drop.classList.add('is-over'); } },
    ondragleave: () => drop.classList.remove('is-over'),
    ondrop: (e) => { e.preventDefault(); drop.classList.remove('is-over'); if (from === null) take(e.dataTransfer.files); },
  }, icon('plus'), label, h('small', {}, 'Choose many at once, or drop them here'), h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: (e) => { take(e.target.files); e.target.value = ''; } }));
  draw();
  return box;
}

/* ---------- A small form builder for all settings screens ---------- */

let ids = 0;
function field(f, obj, changed) {
  const id = `f${++ids}`;
  const set = (v) => { obj[f.key] = v; changed(); };
  const wrap = (input, cls = '') => h('div', { class: `f ${f.wide ? 'f--wide' : ''} ${cls}` }, h('label', { for: id }, f.label), input, f.hint && h('p', { class: 'hint' }, f.hint));
  const v = obj[f.key];

  if (f.type === 'toggle') return h('label', { class: `tick ${f.wide ? 'f--wide' : ''}` }, h('input', { type: 'checkbox', checked: Boolean(v), onchange: (e) => set(e.target.checked) }), h('span', {}, f.label, f.hint && h('small', {}, f.hint)));
  if (f.type === 'area') return wrap(h('textarea', { id, rows: f.rows || 4, value: v || '', oninput: (e) => set(e.target.value) }), 'f--wide');
  if (f.type === 'select') return wrap(h('select', { id, onchange: (e) => set(e.target.value) }, f.options().map(([val, label]) => h('option', { value: val, selected: val === v }, label))));
  if (f.type === 'colour') return wrap(h('input', { id, type: 'color', value: v || '#2f22c9', oninput: (e) => set(e.target.value) }));
  if (f.type === 'image') {
    const holder = h('div', { class: 'one' });
    const draw = () => holder.replaceChildren(
      obj[f.key] ? h('img', { src: obj[f.key], alt: '' }) : h('span', { class: 'one__none' }, 'No picture yet'),
      h('label', { class: 'btn btn--plain' }, obj[f.key] ? 'Change' : 'Upload', h('input', {
        type: 'file', accept: 'image/*', class: 'vh', onchange: async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try { set(await upload(file, 2200)); draw(); } catch (err) { note(err.message, true); }
        },
      })),
      obj[f.key] ? h('button', { type: 'button', class: 'text', onclick: () => { set(''); draw(); } }, 'Remove') : '',
    );
    draw();
    return h('div', { class: 'f f--wide' }, h('span', { class: 'lab' }, f.label), holder, f.hint && h('p', { class: 'hint' }, f.hint));
  }
  if (f.type === 'lines') return listField(f, obj, changed, (arr, i) => h('input', { 'aria-label': `${f.one} ${i + 1}`, value: arr[i], oninput: (e) => { arr[i] = e.target.value; changed(); } }), () => '');
  if (f.type === 'choose') return listField(f, obj, changed, (arr, i) => h('select', { 'aria-label': `${f.one} ${i + 1}`, onchange: (e) => { arr[i] = e.target.value; changed(); } }, f.options().map(([val, label]) => h('option', { value: val, selected: val === arr[i] }, label))), () => f.options()[0][0]);
  if (f.type === 'list') return listField(f, obj, changed, (arr, i) => h('div', { class: 'grid' }, f.fields.map((x) => field(x, arr[i], changed))), () => structuredClone(f.blank), true);
  return wrap(h('input', {
    id, type: f.type || 'text', value: v ?? '', placeholder: f.placeholder, min: f.type === 'number' ? 0 : null, step: f.type === 'number' ? 'any' : null,
    oninput: (e) => set(f.type === 'number' ? Number(e.target.value) : e.target.value),
  }));
}

function listField(f, obj, changed, body, blank, cards = false) {
  const arr = (obj[f.key] ||= []);
  const holder = h('div', { class: `list ${cards ? 'list--cards' : ''}` });
  const move = (i, by) => { arr.splice(i + by, 0, ...arr.splice(i, 1)); changed(); draw(); };
  const draw = () => holder.replaceChildren(...arr.map((_, i) => h('div', { class: 'list__row' }, body(arr, i), h('div', { class: 'list__do' },
    h('button', { type: 'button', 'aria-label': `Move ${f.one} ${i + 1} up`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
    h('button', { type: 'button', 'aria-label': `Move ${f.one} ${i + 1} down`, disabled: i === arr.length - 1, onclick: () => move(i, 1) }, '↓'),
    h('button', { type: 'button', 'aria-label': `Remove ${f.one} ${i + 1}`, onclick: () => { arr.splice(i, 1); changed(); draw(); } }, icon('trash'))))));
  draw();
  return h('div', { class: 'f f--wide' }, f.label && h('span', { class: 'lab' }, f.label), f.hint && h('p', { class: 'hint' }, f.hint), holder,
    h('button', { type: 'button', class: 'btn btn--plain', onclick: () => { arr.push(blank()); changed(); draw(); } }, icon('plus'), `Add ${f.one}`));
}

/** One settings screen: sections of fields and a Save bar that appears after a change. */
function settingsView(title, text, sections) {
  const draft = structuredClone(D.settings);
  const save = h('button', { type: 'button', class: 'btn', onclick: async () => {
    save.disabled = true;
    try {
      const r = await api('settings', draft);
      D.settings = r.settings;
      D.checklist = r.checklist;
      dirty = false;
      note('Saved. Your shop is updated.');
      render();
    } catch (err) { note(err.message, true); save.disabled = false; }
  } }, 'Save changes');
  const bar = h('div', { class: 'savebar', hidden: true }, h('span', {}, 'You have changes that aren’t saved.'), save);
  const changed = () => { dirty = true; bar.hidden = false; };
  return [head(title, text), ...sections.map((s) => h('section', { class: 'box' }, h('h2', {}, s.title), s.text && h('p', { class: 'hint' }, s.text),
    s.help && h('dl', { class: 'howto' }, s.help.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    s.fields.length > 0 && h('div', { class: 'grid' }, s.fields.map((f) => field(f, s.at ? s.at.split('.').reduce((o, k) => o[k], draft) : draft, changed))))), bar];
}

const collectionOptions = () => D.settings.collections.map((c) => [c.handle, c.title]);
const pic = (hint) => ({ key: 'image', label: 'Picture', type: 'image', hint });
const linkTo = { key: 'link', label: 'Opens this link', hint: 'Example: /collections/gowns' };

/* ---------- Screens ---------- */

let dirty = false;
let editing = null;

const views = {
  start() {
    const real = D.orders.filter((o) => !['pending_payment', 'cancelled'].includes(o.status));
    const open = real.filter((o) => ['placed', 'packed'].includes(o.status));
    const month = real.filter((o) => Date.now() - new Date(o.createdAt) < 30 * 864e5);
    const low = D.products.filter((p) => p.status === 'active' && !p.sample).flatMap((p) => p.colors.flatMap((c) => p.sizes.filter((s) => c.stock[s] < 3).map((s) => `${p.title}, ${c.name}, ${s}: ${c.stock[s]} left`)));
    const s = D.settings;
    const on = [
      s.offers.multiBuy.enabled && `${s.offers.multiBuy.percent}% off when someone buys ${s.offers.multiBuy.minItems} or more`,
      ...s.offers.coupons.filter((c) => c.active).map((c) => `Code ${c.code}: ${c.percent ? `${c.percent}% off` : `${money(c.flat)} off`}`),
      !s.shipping.standard.fee && 'Free standard delivery on every order',
      s.shipping.cod.enabled && `Cash on delivery${s.shipping.cod.maxOrder ? ` up to ${money(s.shipping.cod.maxOrder)}` : ''}`,
      `${s.returns.days}-day exchange and return`,
    ].filter(Boolean);
    return [
      head('Start here', 'Everything left to do before your shop goes live.', h('a', { class: 'btn', href: '#products', onclick: () => { editing = blankProduct(); } }, icon('plus'), 'Add a product')),
      h('div', { class: 'stats' }, [['Orders to send', open.length], ['Orders in 30 days', month.length], ['Sales in 30 days', paise(month.reduce((t, o) => t + o.totals.total, 0))], ['Unread messages', D.messages.filter((m) => !m.read).length]].map(([k, v]) => h('div', {}, h('b', {}, String(v)), h('span', {}, k)))),
      h('section', { class: 'box' }, h('h2', {}, `${D.checklist.filter((c) => c.done).length} of ${D.checklist.length} done`),
        h('ul', { class: 'todo' }, D.checklist.map((c) => h('li', { class: c.done ? 'is-done' : '' }, h('i', {}, c.done ? icon('check') : ''), h('div', {}, h('b', {}, c.title), h('p', {}, c.text)), !c.done && c.view ? h('a', { class: 'btn btn--plain', href: `#${c.view}` }, 'Open') : '')))),
      h('section', { class: 'box' }, h('h2', {}, 'Offers and promises switched on now'), h('p', { class: 'hint' }, 'Shoppers see and get these. Change them under Offers and Delivery.'), h('ul', { class: 'plain' }, on.map((x) => h('li', {}, x)))),
      low.length > 0 && h('section', { class: 'box' }, h('h2', {}, 'Running low'), h('ul', { class: 'plain' }, low.slice(0, 20).map((x) => h('li', {}, x)), low.length > 20 && h('li', {}, `and ${low.length - 20} more`))),
      passwordBox(),
    ];
  },

  products: () => (editing ? productEditor(editing) : productList()),
  orders: () => orderList(),

  messages() {
    const act = async (m, action) => { try { D.messages = (await api(`messages/${m.id}`, { action })).messages; render(); } catch (err) { note(err.message, true); } };
    return [
      head('Messages', 'Questions from product pages and the contact form.'),
      h('section', { class: 'box' }, D.messages.length ? D.messages.map((m) => h('article', { class: `msg ${m.read ? '' : 'is-new'}` },
        h('header', {}, h('b', {}, m.name), h('span', {}, when(m.at)), m.product && h('span', {}, `About ${m.product.title}`)), h('p', {}, m.message),
        h('footer', {}, h('a', { href: `mailto:${m.email}` }, m.email), m.phone && h('a', { href: `tel:${m.phone}` }, m.phone),
          h('button', { type: 'button', class: 'text', onclick: () => act(m, m.read ? 'unread' : 'read') }, m.read ? 'Mark as unread' : 'Mark as read'),
          h('button', { type: 'button', class: 'text', onclick: async () => { if (await ask('Delete this message?', 'It can’t be brought back.', 'Delete message')) act(m, 'delete'); } }, 'Delete')))) : empty('No messages yet.')),
      h('section', { class: 'box' }, h('h2', {}, `Email list (${D.subscribers.length})`), D.subscribers.length ? [h('p', { class: 'hint' }, 'People who joined from the footer.'), h('textarea', { rows: 4, readonly: true, 'aria-label': 'Email list', value: D.subscribers.map((s) => s.email).join('\n') })] : empty('Nobody has joined yet.')),
      h('section', { class: 'box' }, h('h2', {}, 'Emails from the shop'), h('p', { class: 'hint' }, 'Saved means the email was written but not sent, because no email service is connected.'),
        D.outbox.length ? h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, D.outbox.map((e) => h('tr', {}, h('td', {}, when(e.at)), h('td', {}, e.to), h('td', {}, e.subject), h('td', {}, h('span', { class: `pill pill--${e.status}` }, e.status))))))) : empty('No emails yet.')),
    ];
  },

  reviews() {
    const act = async (r, action) => { try { D.reviews = (await api(`reviews/${r.id}`, { action })).reviews; render(); } catch (err) { note(err.message, true); } };
    return [
      head('Reviews', 'New reviews wait here until you approve them.'),
      h('section', { class: 'box' }, D.reviews.length ? D.reviews.map((r) => h('article', { class: `msg ${r.status === 'waiting' ? 'is-new' : ''}` },
        h('header', {}, h('b', {}, `${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}  ${r.title}`), h('span', { class: `pill pill--${r.status}` }, r.status)), h('p', {}, r.body),
        h('footer', {}, h('span', {}, `${r.name}${r.verified ? ', bought it here' : ''}, on ${D.products.find((p) => p.id === r.productId)?.title || 'a deleted product'}`),
          r.status !== 'approved' && h('button', { type: 'button', class: 'text', onclick: () => act(r, 'approve') }, 'Approve'), r.status === 'approved' && h('button', { type: 'button', class: 'text', onclick: () => act(r, 'hide') }, 'Hide'),
          h('button', { type: 'button', class: 'text', onclick: async () => { if (await ask('Delete this review?', 'It can’t be brought back.', 'Delete review')) act(r, 'delete'); } }, 'Delete')))) : empty('No reviews yet. They arrive from the form on each product page.')),
    ];
  },

  front: () => settingsView('Home page', 'Change the pictures, words and rows on your front page.', [
    { title: 'Slides at the top', at: 'home', fields: [{ key: 'slides', type: 'list', one: 'slide', blank: { heading: 'New heading', text: '', button: 'Shop now', link: '/collections/all', image: '', colour: '#2f22c9' }, fields: [{ key: 'heading', label: 'Heading' }, { key: 'text', label: 'Line below it' }, { key: 'button', label: 'Button' }, linkTo, { key: 'colour', label: 'Background colour', type: 'colour', hint: 'White words sit on this, so pick a dark colour.' }, pic('About 1300 by 1000 pixels. Keep the important part in the middle.')] }] },
    { title: 'Shop by style', text: 'Change a style’s picture under Shop details, Collections.', at: 'home', fields: [{ key: 'categories', type: 'choose', one: 'style', options: collectionOptions }] },
    { title: 'Product rows', at: 'home', fields: [{ key: 'rows', type: 'list', one: 'row', blank: { title: 'New row', collection: 'all', style: 'slider', count: 10 }, fields: [{ key: 'title', label: 'Heading' }, { key: 'collection', label: 'Shows', type: 'select', options: collectionOptions }, { key: 'style', label: 'Layout', type: 'select', options: () => [['grid', 'Grid'], ['slider', 'Scrolls sideways']] }, { key: 'count', label: 'How many', type: 'number' }] }] },
    { title: 'Wide banners', at: 'home', fields: [{ key: 'banners', type: 'list', one: 'banner', blank: { heading: 'New banner', text: '', link: '/collections/all', image: '', colour: '#0f6f7c' }, fields: [{ key: 'heading', label: 'Heading' }, { key: 'text', label: 'Line below it' }, linkTo, { key: 'colour', label: 'Background colour', type: 'colour' }, pic('About 900 by 640 pixels.')] }] },
    { title: 'Occasions', at: 'home', fields: [{ key: 'occasions', type: 'list', one: 'occasion', blank: { heading: 'New occasion', link: '/collections/all', image: '', colour: '#c8456b' }, fields: [{ key: 'heading', label: 'Name' }, linkTo, pic('About 800 by 600 pixels.')] }] },
    { title: 'Questions and answers', text: 'Words in {{double brackets}} fill themselves in from your settings.', at: 'home', fields: [{ key: 'faqs', type: 'list', one: 'question', blank: { q: 'New question', a: '' }, fields: [{ key: 'q', label: 'Question', wide: true }, { key: 'a', label: 'Answer', type: 'area', rows: 3 }] }] },
  ]),

  offers: () => settingsView('Offers', 'Only one offer is used per order: the one that saves the shopper more.', [
    { title: 'Buy more, save more', at: 'offers.multiBuy', fields: [{ key: 'enabled', label: 'Take money off when someone buys several items', type: 'toggle', wide: true }, { key: 'minItems', label: 'Number of items', type: 'number' }, { key: 'percent', label: 'Percent off', type: 'number' }] },
    { title: 'Coupon codes', at: 'offers', fields: [{ key: 'coupons', type: 'list', one: 'coupon', blank: { code: '', percent: 10, flat: 0, minSpend: 0, expires: '', oncePerCustomer: false, active: true }, fields: [{ key: 'code', label: 'Code' }, { key: 'percent', label: 'Percent off', type: 'number' }, { key: 'flat', label: 'Or rupees off', type: 'number', hint: 'Used only when percent is 0.' }, { key: 'minSpend', label: 'Smallest order in ₹', type: 'number' }, { key: 'expires', label: 'Last day', type: 'date' }, { key: 'active', label: 'Switched on', type: 'toggle' }, { key: 'oncePerCustomer', label: 'Once per customer', type: 'toggle' }] }] },
    { title: 'Welcome code', at: 'offers', fields: [{ key: 'newsletterCoupon', label: 'Code shown to people who join the email list', hint: 'It must also be in the list above. Leave empty for no code.' }] },
    { title: 'Messages at the very top', text: 'These take turns in the strip above the menu. Keep them true to your offers.', fields: [{ key: 'announcements', type: 'lines', one: 'message' }] },
  ]),

  delivery: () => settingsView('Delivery', 'Charges, dates and cash on delivery.', [
    { title: 'Standard delivery', at: 'shipping.standard', fields: [{ key: 'label', label: 'Name' }, { key: 'fee', label: 'Charge in ₹', type: 'number', hint: '0 means free.' }, { key: 'freeOver', label: 'Free on orders above ₹', type: 'number', hint: '0 means never.' }, { key: 'minDays', label: 'Fastest, in days', type: 'number' }, { key: 'maxDays', label: 'Slowest, in days', type: 'number' }] },
    { title: 'Express delivery', at: 'shipping.express', fields: [{ key: 'enabled', label: 'Offer express delivery', type: 'toggle', wide: true }, { key: 'label', label: 'Name' }, { key: 'fee', label: 'Charge in ₹', type: 'number' }, { key: 'minDays', label: 'Fastest, in days', type: 'number' }, { key: 'maxDays', label: 'Slowest, in days', type: 'number' }] },
    { title: 'Far-off places', at: 'shipping', fields: [{ key: 'remoteExtraDays', label: 'Extra days', type: 'number', hint: 'Added for the north-east, Jammu and Kashmir, Ladakh and the islands.' }] },
    { title: 'Cash on delivery', at: 'shipping.cod', fields: [{ key: 'enabled', label: 'Accept cash on delivery', type: 'toggle', wide: true }, { key: 'fee', label: 'Handling charge in ₹', type: 'number' }, { key: 'maxOrder', label: 'Largest order in ₹', type: 'number', hint: '0 means no limit.' }] },
    { title: 'Returns', at: 'returns', fields: [{ key: 'days', label: 'Days to ask for an exchange or return', type: 'number' }, { key: 'refundDays', label: 'Working days to send a refund', type: 'number', hint: 'Counted from when you get the piece back.' }] },
  ]),

  details: () => settingsView('Shop details', 'Your name, contact details, menu, collections and size guide.', [
    { title: 'Brand', at: 'brand', fields: [{ key: 'name', label: 'Shop name' }, { key: 'tagline', label: 'Short line about the shop', hint: 'Shown in Google results and browser tabs.' }, { key: 'description', label: 'Description for Google', wide: true }, { key: 'logo', label: 'Logo', type: 'image', hint: 'Optional. Without one, the round mark and shop name are shown.' }] },
    { title: 'Contact', at: 'contact', fields: [{ key: 'legalName', label: 'Registered business name' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'whatsapp', label: 'WhatsApp number', type: 'tel', hint: 'With country code, like 919876543210.' }, { key: 'hours', label: 'Opening hours' }, { key: 'gstin', label: 'GSTIN' }, { key: 'grievanceOfficer', label: 'Grievance officer', hint: 'Indian e-commerce rules ask online shops to name one.' }, { key: 'address', label: 'Address', type: 'area', rows: 3 }] },
    { title: 'Social pages', at: 'social', fields: ['instagram', 'facebook', 'youtube', 'pinterest'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), placeholder: 'https://' })) },
    { title: 'Menu', fields: [{ key: 'menu', type: 'list', one: 'menu link', blank: { label: 'New link', link: '/collections/all' }, fields: [{ key: 'label', label: 'Words' }, linkTo] }] },
    { title: 'Collections', text: 'Products join a category when you tick it on the product. Label and price collections fill themselves.', fields: [{ key: 'collections', type: 'list', one: 'collection', blank: { handle: '', title: 'New collection', description: '', image: '', rule: 'category', value: '' }, fields: [{ key: 'title', label: 'Name' }, { key: 'handle', label: 'Link name', hint: 'Small letters and dashes. Leave empty to make one from the name.' }, { key: 'rule', label: 'Filled by', type: 'select', options: () => [['category', 'Products I tick'], ['tag', 'A label'], ['maxPrice', 'Price up to'], ['all', 'Every product']] }, { key: 'value', label: 'Label or price', hint: 'Only for the label and price choices.' }, { key: 'description', label: 'Line under the heading', wide: true }, pic('About 600 by 760 pixels.')] }] },
    { title: 'Size guide', text: 'Check these against your own clothes. The first number also shows on the size buttons.', at: 'sizeGuide', fields: [{ key: 'note', label: 'Note', wide: true }, { key: 'columns', label: 'Columns', type: 'lines', one: 'column' }, { key: 'rows', label: 'Sizes', type: 'list', one: 'size', blank: { size: '', values: ['', '', ''] }, fields: [{ key: 'size', label: 'Size' }, { key: 'values', label: 'Measurements, in column order', type: 'lines', one: 'number' }] }] },
    { title: 'Reviews', at: 'reviews', fields: [{ key: 'needApproval', label: 'Let me read reviews before they show', type: 'toggle', wide: true }] },
  ]),

  pages: () => settingsView('Pages', 'Drafts to start from. Read each one and change it to match how you work.', [
    { title: 'Checked', fields: [{ key: 'pagesChecked', label: 'I have read these pages and they are correct', type: 'toggle', wide: true }] },
    { title: 'How to write', fields: [], help: [
      ['## Heading', 'Makes a heading'], ['- Point', 'Makes a bullet'],
      ['{{priceList}}', 'Table of your real prices, on its own line'], ['{{deliveryCharges}}', 'Table of delivery charges, on its own line'], ['{{contactCard}}', 'Your contact details, on its own line'],
      ['{{returnDays}}  {{refundDays}}', 'Numbers from the Delivery screen'], ['{{brand}}  {{legalName}}  {{email}}  {{phone}}', 'From Shop details'],
      ['{{offerLine}}  {{paymentLine}}  {{codLine}}', 'Your current offer and ways to pay'],
    ] },
    { title: 'Your pages', fields: [{ key: 'pages', type: 'list', one: 'page', blank: { handle: '', title: 'New page', group: 'help', body: '' }, fields: [{ key: 'title', label: 'Title' }, { key: 'handle', label: 'Link name', hint: 'Shown as /pages/link-name. Checkout links to refund-policy, privacy-policy and terms-and-conditions, so keep those names.' }, { key: 'group', label: 'Footer column', type: 'select', options: () => [['policy', 'Policies'], ['help', 'Help'], ['hidden', 'Not in the footer']] }, { key: 'body', label: 'Text', type: 'area', rows: 14 }] }] },
  ]),
};

const passwordBox = () => h('section', { class: 'box' }, h('h2', {}, 'Admin password'), h('form', { class: 'inline', onsubmit: async (e) => {
  e.preventDefault();
  const f = e.target;
  try { await api('password', { current: f.current.value, next: f.next.value }); f.reset(); note('Password changed'); } catch (err) { note(err.message, true); }
} }, h('label', {}, 'Current password', h('input', { type: 'password', name: 'current', autocomplete: 'current-password' })), h('label', {}, 'New password', h('input', { type: 'password', name: 'next', autocomplete: 'new-password' })), h('button', { class: 'btn btn--plain' }, 'Change password')));

/* ---------- Products ---------- */

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', 'Free Size'];
const blankProduct = () => ({ title: '', price: '', compareAt: '', status: 'active', categories: [], tags: ['new'], sizes: ['S', 'M', 'L', 'XL'], colors: [{ name: '', hex: '#2b2a8f', images: [], stock: {} }], description: '', details: ['Fabric', 'Work', 'In the set', 'Length', 'Care', 'Model'].map((label) => ({ label, value: '' })) });
const cover = (p) => p.colors.find((c) => c.images.length)?.images[0] || `/art/product/${p.id}.svg?c=${(p.colors[0]?.hex || '#2b2a8f').slice(1)}`;
const stockOf = (p) => p.colors.reduce((t, c) => t + p.sizes.reduce((n, s) => n + (c.stock[s] || 0), 0), 0);
let find = '';

function productList() {
  const samples = D.products.filter((p) => p.sample).length;
  const rows = h('div', { class: 'prods' });
  const price = (p, key, label) => h('input', { type: 'number', min: 0, step: 'any', value: p[key] ?? '', 'aria-label': `${label} of ${p.title}`, onchange: async (e) => {
    try {
      const r = await api('products', { ...p, [key]: e.target.value === '' ? null : Number(e.target.value) });
      D.products[D.products.findIndex((x) => x.id === p.id)] = r.product;
      D.checklist = r.checklist;
      note(`${p.title} saved`);
      draw();
    } catch (err) { note(err.message, true); e.target.value = p[key] ?? ''; }
  } });
  const draw = () => {
    const list = D.products.filter((p) => p.title.toLowerCase().includes(find.toLowerCase()));
    rows.replaceChildren(...(list.length ? list.map((p) => {
      const n = p.colors.reduce((t, c) => t + c.images.length, 0);
      return h('article', {}, h('img', { src: cover(p), alt: '', loading: 'lazy' }),
        h('div', { class: 'prods__name' }, h('button', { type: 'button', class: 'text', onclick: () => { editing = structuredClone(p); render(); } }, p.title), h('span', {}, [p.sample && 'Sample', p.status === 'draft' && 'Hidden', `${p.colors.length} ${p.colors.length === 1 ? 'colour' : 'colours'}`, `${n} ${n === 1 ? 'photo' : 'photos'}`, `${stockOf(p)} in stock`].filter(Boolean).join(', '))),
        h('label', {}, 'Price ₹', price(p, 'price', 'Price')), h('label', {}, 'Was ₹', price(p, 'compareAt', 'Old price')),
        h('button', { type: 'button', class: 'btn btn--plain', onclick: () => { editing = structuredClone(p); render(); } }, 'Edit'));
    }) : [empty(find ? 'No product has that name.' : 'No products yet. Add your first one.')]));
  };
  draw();
  return [
    head('Products', `${D.products.length} in total. Change a price here, or press Edit for photos, colours, sizes and stock.`, h('button', { type: 'button', class: 'btn', onclick: () => { editing = blankProduct(); render(); } }, icon('plus'), 'Add a product')),
    samples > 0 && h('div', { class: 'tip' }, h('p', {}, `${samples} of these are samples, with made-up prices and drawn pictures.`), h('button', { type: 'button', class: 'btn btn--plain', onclick: async () => {
      if (!(await ask('Remove all samples?', `This deletes ${samples} sample products. Your own products stay.`, 'Remove samples'))) return;
      try { D = await api('samples/delete', {}); note('Samples removed'); render(); } catch (err) { note(err.message, true); }
    } }, 'Remove all samples')),
    h('input', { type: 'search', class: 'find', placeholder: 'Find a product', 'aria-label': 'Find a product', value: find, oninput: (e) => { find = e.target.value; draw(); } }), rows,
  ];
}

function productEditor(p) {
  const s = D.settings;
  const fresh = !p.id;
  const changed = () => { dirty = true; };
  const errors = {};
  const oops = (key) => (errors[key] = h('p', { class: 'bad', hidden: true, role: 'alert' }));
  const input = (key, label, attrs = {}, hint = '') => {
    const id = `p-${key}`;
    return h('div', { class: `f ${attrs.wide ? 'f--wide' : ''}` }, h('label', { for: id }, label), h('input', { id, ...attrs, wide: null, value: p[key] ?? '', oninput: (e) => { p[key] = e.target.value; changed(); } }), hint && h('p', { class: 'hint' }, hint), oops(key));
  };
  const toggle = (arr, value, label) => h('label', { class: 'chipbox' }, h('input', { type: 'checkbox', checked: arr.includes(value), onchange: (e) => { if (e.target.checked) arr.push(value); else arr.splice(arr.indexOf(value), 1); changed(); } }), h('span', {}, label));

  /* Sizes */
  const sizes = h('div', { class: 'chipset' });
  const drawSizes = () => {
    const known = [...new Set([...ALL_SIZES, ...p.sizes])];
    sizes.replaceChildren(...known.map((z) => h('label', { class: 'chipbox' }, h('input', { type: 'checkbox', checked: p.sizes.includes(z), onchange: (e) => {
      p.sizes = e.target.checked ? known.filter((k) => k === z || p.sizes.includes(k)) : p.sizes.filter((k) => k !== z);
      changed();
      drawColours();
    } }), h('span', {}, z))));
  };
  const own = h('input', { 'aria-label': 'Your own size', placeholder: 'Your own size, like 2 to 3 years', maxlength: 16 });
  const addOwn = () => { const z = own.value.trim(); if (z && !p.sizes.includes(z)) { p.sizes.push(z); changed(); drawSizes(); drawColours(); } own.value = ''; };

  /* Colours, each with its own photos and stock */
  const colours = h('div', { class: 'colours' });
  const drawColours = () => colours.replaceChildren(...p.colors.map((c, i) => h('section', { class: 'colour' },
    h('div', { class: 'colour__top' },
      h('label', {}, 'Colour', h('input', { type: 'color', value: c.hex, 'aria-label': `Shade of colour ${i + 1}`, oninput: (e) => { c.hex = e.target.value; changed(); } })),
      h('label', { class: 'grow' }, 'Name shoppers see', h('input', { value: c.name, placeholder: 'Wine red', maxlength: 30, oninput: (e) => { c.name = e.target.value; changed(); } })),
      p.colors.length > 1 && h('button', { type: 'button', class: 'text', onclick: async () => { if (!c.images.length || await ask('Remove this colour?', `${c.name || 'This colour'} and its ${c.images.length} photos will be taken off the product.`, 'Remove colour')) { p.colors.splice(i, 1); changed(); drawColours(); } } }, 'Remove colour')),
    photoGrid(c.images, changed),
    p.sizes.length > 0 && h('div', { class: 'stock' }, h('span', { class: 'lab' }, 'How many you have'), h('div', { class: 'stock__row' }, p.sizes.map((z) => h('label', {}, z, h('input', { type: 'number', min: 0, step: 1, value: c.stock[z] ?? 0, 'aria-label': `Stock of ${z}`, oninput: (e) => { c.stock[z] = Math.max(0, Math.trunc(Number(e.target.value)) || 0); changed(); } }))))),
  )));

  /* Details */
  const details = { details: p.details };

  const save = h('button', { type: 'button', class: 'btn', onclick: async () => {
    save.disabled = true;
    Object.values(errors).forEach((e) => { e.hidden = true; });
    try {
      const r = await api('products', { ...p, sample: false, details: details.details, price: Number(p.price), compareAt: p.compareAt ? Number(p.compareAt) : null });
      const at = D.products.findIndex((x) => x.id === r.product.id);
      if (at < 0) D.products.unshift(r.product); else D.products[at] = r.product;
      D.checklist = r.checklist;
      dirty = false;
      editing = null;
      note(`${r.product.title} saved`);
      render();
    } catch (err) {
      for (const [k, m] of Object.entries(err.fields || {})) if (errors[k]) { errors[k].textContent = m; errors[k].hidden = false; }
      errors[Object.keys(err.fields || {})[0]]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      note(err.message, true);
      save.disabled = false;
    }
  } }, 'Save product');

  drawSizes();
  drawColours();
  return [
    head(fresh ? 'Add a product' : p.title, p.sample ? 'This is a sample. It becomes yours when you save it.' : '', h('button', { type: 'button', class: 'btn btn--plain', onclick: async () => { if (!dirty || await ask('Leave without saving?', 'Your changes to this product will be lost.', 'Leave')) { dirty = false; editing = null; render(); } } }, 'Back to products'), !fresh && h('a', { class: 'btn btn--plain', href: `/products/${p.handle}`, target: '_blank', rel: 'noopener' }, 'View in shop')),
    h('section', { class: 'box' }, h('div', { class: 'grid' }, input('title', 'Name', { wide: true, maxlength: 120 }), input('price', 'Price in ₹', { type: 'number', min: 0, step: 'any' }, 'The price shoppers pay, tax included.'), input('compareAt', 'Price before discount in ₹', { type: 'number', min: 0, step: 'any' }, 'Optional. Shown crossed out.'))),
    h('section', { class: 'box' }, h('h2', {}, 'Sizes'), sizes, h('div', { class: 'addrow' }, own, h('button', { type: 'button', class: 'btn btn--plain', onclick: addOwn }, 'Add size')), oops('sizes')),
    h('section', { class: 'box' }, h('h2', {}, 'Colours, photos and stock'), h('p', { class: 'hint' }, 'Each colour has its own photos, up to 30. When a shopper picks a colour, its photos show. Tall photos, 3 by 4, look best.'), colours, oops('colors'),
      h('button', { type: 'button', class: 'btn btn--plain', onclick: () => { p.colors.push({ name: '', hex: '#c8456b', images: [], stock: {} }); changed(); drawColours(); } }, icon('plus'), 'Add another colour')),
    h('section', { class: 'box' }, h('h2', {}, 'Where it shows'), h('span', { class: 'lab' }, 'Categories'), h('div', { class: 'chipset' }, s.collections.filter((c) => c.rule === 'category').map((c) => toggle(p.categories, c.handle, c.title))), h('span', { class: 'lab' }, 'Labels'), h('div', { class: 'chipset' }, s.collections.filter((c) => c.rule === 'tag').map((c) => toggle(p.tags, c.value, c.title))),
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: p.status !== 'draft', onchange: (e) => { p.status = e.target.checked ? 'active' : 'draft'; changed(); } }), h('span', {}, 'Show this product in the shop'))),
    h('section', { class: 'box' }, h('h2', {}, 'Description'), h('textarea', { rows: 5, 'aria-label': 'Description', value: p.description, oninput: (e) => { p.description = e.target.value; changed(); } }),
      field({ key: 'details', label: 'Details', type: 'list', one: 'detail', blank: { label: '', value: '' }, fields: [{ key: 'label', label: 'Name' }, { key: 'value', label: 'Detail' }] }, details, changed)),
    h('div', { class: 'savebar' }, !fresh && h('button', { type: 'button', class: 'text text--red', onclick: async () => {
      if (!(await ask(`Delete ${p.title}?`, 'It will be removed from the shop and can’t be brought back. Past orders keep their details.', 'Delete product'))) return;
      try { D.checklist = (await api(`products/${p.id}/delete`, {})).checklist; D.products = D.products.filter((x) => x.id !== p.id); dirty = false; editing = null; note('Product deleted'); render(); } catch (err) { note(err.message, true); }
    } }, 'Delete product'), save),
  ];
}

/* ---------- Orders ---------- */

let show = 'all';
function orderList() {
  const list = D.orders.filter((o) => show === 'all' || o.status === show);
  const filters = ['all', 'placed', 'packed', 'shipped', 'delivered', 'pending_payment', 'cancelled'];
  const paid = (o) => ({ paid: 'Paid online', due: 'Collect cash', collected: 'Cash collected', waiting: 'Not paid' })[o.payment.status];
  const card = (o) => {
    const c = o.customer;
    const t = { ...o.tracking };
    const status = h('select', { 'aria-label': 'Status', disabled: ['pending_payment', 'cancelled'].includes(o.status) }, ['placed', 'packed', 'shipped', 'delivered', 'cancelled', ...(o.status === 'pending_payment' ? ['pending_payment'] : [])].map((x) => h('option', { value: x, selected: x === o.status }, D.statuses[x])));
    const save = async () => {
      if (status.value === 'cancelled' && o.status !== 'cancelled' && !(await ask(`Cancel order ${o.id}?`, o.payment.status === 'paid' ? 'The items go back into stock. This order was paid online, so also send the refund from your payment gateway’s dashboard.' : 'The items go back into stock. This can’t be undone.', 'Cancel order'))) return;
      try {
        const r = await api(`orders/${o.id}`, { status: status.value, tracking: t });
        D.orders[D.orders.findIndex((x) => x.id === o.id)] = r.order;
        D.products = r.products;
        D.outbox = r.outbox;
        note(`Order ${o.id} updated`);
        render();
      } catch (err) { note(err.message, true); }
    };
    return h('details', { class: 'order' }, h('summary', {}, h('b', {}, o.id), h('span', {}, when(o.createdAt)), h('span', {}, `${c.firstName} ${c.lastName}, ${c.city}`), h('span', { class: `pill pill--${o.status}` }, o.statusLabel), h('span', { class: `pill pill--${o.payment.status}` }, paid(o)), h('b', {}, paise(o.totals.total))),
      h('div', { class: 'order__in' },
        o.alert && h('p', { class: 'bad f--wide' }, o.alert),
        h('div', {}, h('h3', {}, 'Items'), h('ul', { class: 'plain' }, o.items.map((i) => h('li', {}, h('b', {}, i.title), h('br'), `${i.colorName}, ${i.size}, quantity ${i.qty}, ${paise(i.total)}`))), o.totals.discount && h('p', {}, `${o.totals.discount.label}: −${paise(o.totals.discount.amount)}`), h('p', {}, `${o.totals.shipping.label}: ${o.totals.shipping.amount ? paise(o.totals.shipping.amount) : 'free'}`), o.note && h('p', { class: 'tip' }, `Note: ${o.note}`)),
        h('div', {}, h('h3', {}, 'Deliver to'), h('p', { class: 'addr' }, [`${c.firstName} ${c.lastName}`, c.address1, c.address2, `${c.city}, ${c.state} ${c.pin}`].filter(Boolean).join('\n')), h('p', {}, h('a', { href: `tel:+91${c.phone}` }, c.phone), h('br'), h('a', { href: `mailto:${c.email}` }, c.email)), o.payment.paymentId && h('p', { class: 'hint' }, `Payment ID ${o.payment.paymentId}`)),
        h('div', {}, h('h3', {}, 'Update'), h('label', { class: 'f' }, 'Status', status), h('label', { class: 'f' }, 'Courier', h('input', { value: t.courier, oninput: (e) => { t.courier = e.target.value; } })), h('label', { class: 'f' }, 'Tracking number', h('input', { value: t.number, oninput: (e) => { t.number = e.target.value; } })), h('label', { class: 'f' }, 'Tracking link', h('input', { value: t.url, placeholder: 'https://', oninput: (e) => { t.url = e.target.value; } })), h('button', { type: 'button', class: 'btn', onclick: save }, 'Save'))));
  };
  return [
    head('Orders', 'Open an order to see the address, change its status or add tracking.', h('a', { class: 'btn btn--plain', href: '/api/admin/orders.csv' }, 'Download for Excel')),
    h('div', { class: 'chipset' }, filters.map((f) => h('button', { type: 'button', class: `chipbtn ${show === f ? 'is-on' : ''}`, onclick: () => { show = f; render(); } }, `${f === 'all' ? 'All' : D.statuses[f]} (${D.orders.filter((o) => f === 'all' || o.status === f).length})`))),
    h('section', { class: 'orders' }, list.length ? list.map(card) : empty('No orders here yet.')),
  ];
}

/* ---------- Moving around ---------- */

const current = () => (views[location.hash.slice(1)] ? location.hash.slice(1) : 'start');

function render() {
  const id = current();
  main.replaceChildren(...views[id]().flat(9).filter(Boolean));
  $$('[data-nav]').forEach((a) => (a.dataset.nav === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const dots = { start: D.checklist.filter((c) => !c.done).length, orders: D.orders.filter((o) => o.status === 'placed').length, messages: D.messages.filter((m) => !m.read).length, reviews: D.reviews.filter((r) => r.status === 'waiting').length };
  $$('[data-dot]').forEach((d) => { const n = dots[d.dataset.dot] || 0; d.textContent = n; d.hidden = !n; });
}

$('.side').addEventListener('click', async (e) => {
  const a = e.target.closest('[data-nav], .side__mark');
  if (a && dirty) {
    e.preventDefault();
    if (!(await ask('Leave without saving?', 'The changes on this screen will be lost.', 'Leave'))) return;
    dirty = false;
    editing = null;
    if (location.hash === a.getAttribute('href')) render(); else location.hash = a.getAttribute('href');
  } else if (a) {
    editing = null;
    if (location.hash === a.getAttribute('href')) render();
  }
  if (e.target.closest('[data-signout]')) { await api('logout', {}).catch(() => {}); location.href = '/admin'; }
});
addEventListener('hashchange', () => { dirty = false; render(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

try {
  D = await api('data');
  render();
} catch (err) { main.replaceChildren(h('p', { class: 'bad' }, err.message)); }
