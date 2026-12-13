import { $, $$, api, calm, esc, icon, later, openDialog, rupees, store, toast } from './core.js';
import { initProduct } from './product.js';

/* ---------- Windows and drawers ---------- */

export function initDialogs() {
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener) {
      if (opener.dataset.chart) showChart(opener.dataset.chart);
      // From the menu or bottom tabs, swap drawers instead of stacking them.
      opener.closest('dialog.drawer')?.close();
      openDialog(opener.dataset.open);
      return;
    }
    if (e.target.closest('[data-close]')) {
      e.target.closest('dialog')?.close();
      return;
    }
    if (e.target instanceof HTMLDialogElement && e.target.open) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });

  $$('#size-guide [data-chart-tab]').forEach((b) => b.addEventListener('click', () => showChart(b.dataset.chartTab)));
  $$('#size-guide [data-unit]').forEach((b) => b.addEventListener('click', () => {
    $$('#size-guide [data-unit]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('#size-guide [data-in]').forEach((td) => {
      const n = Number(td.dataset.in);
      td.textContent = b.dataset.unit === 'cm' && Number.isFinite(n) ? Math.round(n * 2.54) : td.dataset.in;
    });
  }));
}

/** Opens the size table that fits the product: topwear or bottomwear. */
function showChart(n) {
  $$('#size-guide [data-chart-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chartTab === String(n))));
  $$('#size-guide [data-chart-table]').forEach((t) => { t.hidden = t.dataset.chartTable !== String(n); });
}

/* ---------- Dropdown menus. Hovering opens them too, this adds taps and the keyboard. ---------- */

export function initMenus() {
  const items = $$('[data-drop]');
  const set = (li, on) => { li.classList.toggle('is-open', on); $('.nav__more', li).setAttribute('aria-expanded', String(on)); };
  const closeAll = () => items.forEach((li) => set(li, false));
  for (const li of items) {
    $('.nav__more', li).addEventListener('click', () => { const on = !li.classList.contains('is-open'); closeAll(); set(li, on); });
    li.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !li.classList.contains('is-open')) return;
      set(li, false);
      $('.nav__more', li).focus();
    });
    li.addEventListener('focusout', (e) => { if (!li.contains(e.relatedTarget)) set(li, false); });
    li.addEventListener('pointerleave', () => set(li, false));
  }
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-drop]')) closeAll(); });
}

/* ---------- Announcement strip, header, back to top ---------- */

export function initFrame() {
  const strip = $('[data-valance]');
  const lines = strip ? $$('p', strip) : [];
  if (lines.length > 1) {
    let at = 0;
    let hold = false;
    const show = (n) => {
      lines[at].classList.remove('is-on');
      at = (n + lines.length) % lines.length;
      lines[at].classList.add('is-on');
    };
    strip.addEventListener('pointerenter', () => { hold = true; });
    strip.addEventListener('pointerleave', () => { hold = false; });
    strip.addEventListener('focusin', () => { hold = true; });
    strip.addEventListener('focusout', () => { hold = false; });
    $$('[data-valance-step]', strip).forEach((b) => b.addEventListener('click', () => show(at + Number(b.dataset.valanceStep))));
    if (!calm) setInterval(() => { if (!hold && !document.hidden) show(at + 1); }, 4500);
  } else if (strip) {
    $$('[data-valance-step]', strip).forEach((b) => b.remove());
  }

  const head = $('[data-top]');
  const up = $('[data-top-btn]');
  let last = scrollY;
  let queued = false;
  const onScroll = () => {
    queued = false;
    const y = Math.max(0, scrollY);
    if (Math.abs(y - last) > 6) {
      head.classList.toggle('is-tight', y > last && y > 260);
      last = y;
    }
    up.hidden = y < 900;
  };
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();
  up.addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
}

/* ---------- Opening slider ---------- */

export function initHero() {
  const root = $('[data-hero]');
  const slides = root ? $$('[data-slide]', root) : [];
  if (slides.length < 2) return;
  const dots = $$('[data-dot]', root);
  const WAIT = 6000;
  let at = 0;
  let timer;
  let stopped = calm;
  const held = new Set();

  const play = () => {
    clearTimeout(timer);
    const run = !stopped && !held.size && !document.hidden;
    root.classList.toggle('is-paused', !run);
    root.classList.toggle('is-stopped', stopped);
    if (run) timer = setTimeout(() => show(at + 1), WAIT);
  };
  const show = (n) => {
    at = (n + slides.length) % slides.length;
    slides.forEach((s, i) => { s.classList.toggle('is-on', i === at); s.inert = i !== at; });
    dots.forEach((d, i) => (i === at ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    play();
  };
  const hold = (why, on) => { held[on ? 'add' : 'delete'](why); play(); };

  $('[data-hero-prev]', root).addEventListener('click', () => show(at - 1));
  $('[data-hero-next]', root).addEventListener('click', () => show(at + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => show(i)));
  const pause = $('[data-hero-pause]', root);
  pause.addEventListener('click', () => {
    stopped = !stopped;
    pause.setAttribute('aria-label', stopped ? 'Play slides' : 'Pause slides');
    play();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold('mouse', true); });
  root.addEventListener('pointerleave', () => hold('mouse', false));
  root.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) hold('focus', true); });
  root.addEventListener('focusout', () => hold('focus', false));
  document.addEventListener('visibilitychange', play);

  let start = null;
  const stage = $('.hero__stage', root);
  stage.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.3) show(at + (dx < 0 ? 1 : -1));
    start = null;
  });
  addEventListener('pointercancel', () => { start = null; });
  show(0);
}

/* ---------- Rows that scroll left and right: arrows, swipe, mouse drag, keys ---------- */

export function initRail(root) {
  const track = $('[data-track]', root);
  const prev = $('[data-prev]', root);
  const next = $('[data-next]', root);
  const count = $('[data-count]', root);
  const gap = () => parseFloat(getComputedStyle(track).columnGap) || 0;
  const step = () => {
    const first = track.firstElementChild;
    return first ? first.getBoundingClientRect().width + gap() : track.clientWidth;
  };
  // The last item in view has no gap after it, so add one back before dividing.
  const perView = () => Math.max(1, Math.floor((track.clientWidth + gap() + 2) / step()));

  const update = () => {
    const room = track.scrollWidth - track.clientWidth;
    root.classList.toggle('is-short', room < 4);
    const x = track.scrollLeft;
    if (count) {
      // With a counter the row loops round, so both arrows always work.
      const stops = Math.max(1, track.children.length - perView() + 1);
      const at = x >= room - 4 ? stops : Math.min(stops, Math.round(x / step()) + 1);
      count.textContent = `${at} / ${stops}`;
    } else {
      prev.disabled = x < 4;
      next.disabled = x > room - 4;
    }
  };
  const move = (dir) => {
    const room = track.scrollWidth - track.clientWidth;
    const by = count ? step() : step() * perView();
    let to = track.scrollLeft + dir * by;
    if (count && dir > 0 && track.scrollLeft > room - 4) to = 0;
    if (count && dir < 0 && track.scrollLeft < 4) to = room;
    track.scrollTo({ left: to, behavior: calm ? 'auto' : 'smooth' });
  };
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('keydown', (e) => {
    if (e.target !== track) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
  });
  track.addEventListener('scroll', later(update, 40), { passive: true });
  new ResizeObserver(update).observe(track);

  let drag = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: track.scrollLeft, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    root.classList.add('is-dragging');
    track.scrollTo({ left: drag.left - dx, behavior: 'instant' });
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    // Keep the links asleep for a moment so letting go doesn't open a product.
    if (moved) setTimeout(() => root.classList.remove('is-dragging'), 60);
  });
  update();
}

/* ---------- Wishlist ---------- */

export const wish = {
  ids: () => store.get('wish', []),
  paint() {
    const ids = new Set(wish.ids());
    $$('[data-wish]').forEach((b) => b.setAttribute('aria-pressed', String(ids.has(b.dataset.wish))));
    $$('[data-wish-count]').forEach((c) => { c.textContent = ids.size; c.hidden = !ids.size; });
  },
  toggle(id) {
    const ids = wish.ids();
    const on = !ids.includes(id);
    store.set('wish', on ? [id, ...ids].slice(0, 60) : ids.filter((x) => x !== id));
    wish.paint();
    toast(on ? 'Saved to your wishlist' : 'Removed from your wishlist');
    document.dispatchEvent(new CustomEvent('wish:change'));
  },
};

export async function initWishlistPage() {
  const grid = $('[data-wishlist]');
  const none = $('[data-wish-empty]');
  const draw = async () => {
    const ids = wish.ids();
    if (!ids.length) { grid.innerHTML = ''; none.hidden = false; return; }
    try {
      const found = await api(`/api/cards?ids=${ids.map(encodeURIComponent).join(',')}`);
      store.set('wish', found.ids);
      grid.innerHTML = found.markup;
      none.hidden = found.ids.length > 0;
      wish.paint();
    } catch (err) { toast(err.message); }
  };
  document.addEventListener('wish:change', draw);
  await draw();
}

/* ---------- Product cards ---------- */

export function initCards() {
  document.addEventListener('click', async (e) => {
    const heart = e.target.closest('[data-wish]');
    if (heart) { wish.toggle(heart.dataset.wish); return; }

    const sw = e.target.closest('[data-swatch]');
    if (sw) {
      const card = sw.closest('[data-card]');
      $$('[data-swatch]', card).forEach((b) => b.setAttribute('aria-pressed', String(b === sw)));
      $$('[data-card-link]', card).forEach((a) => { a.href = sw.dataset.href; });
      const [one, two] = $$('.card__img', card);
      one.src = sw.dataset.one;
      if (two) two.src = sw.dataset.two || sw.dataset.one;
      return;
    }

    const quick = e.target.closest('[data-quick]');
    if (quick) {
      const body = $('[data-quick-body]');
      const href = quick.closest('[data-card]')?.querySelector('[data-card-link]')?.href;
      const colour = href ? new URL(href).searchParams.get('color') : '';
      quick.disabled = true;
      try {
        const { markup } = await api(`/api/quick/${quick.dataset.quick}${colour ? `?color=${encodeURIComponent(colour)}` : ''}`);
        body.innerHTML = markup;
        openDialog('quick');
        initProduct($('[data-product]', body), { quick: true });
      } catch (err) { toast(err.message); }
      quick.disabled = false;
      return;
    }

    // The photo glides from the card to the product page in browsers that support it.
    const link = e.target.closest('[data-card-link]');
    if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      $$('.pdp .gallery__photo img').forEach((i) => { i.style.viewTransitionName = 'none'; });
      const img = link.closest('[data-card]')?.querySelector('.card__img');
      if (img) img.style.viewTransitionName = 'photo';
    }
  });
  addEventListener('pageshow', () => {
    $$('.card__img').forEach((i) => { i.style.viewTransitionName = ''; });
    $$('.pdp .gallery__photo img').forEach((i) => { i.style.viewTransitionName = ''; });
  });
}

/* ---------- Search ---------- */

export function initSearch() {
  const box = $('[data-search-results]');
  const input = $('[data-search-input]');
  const form = $('[data-search-form]');
  const popular = box.innerHTML;
  let turn = 0;

  const run = later(async () => {
    const q = input.value.trim();
    const mine = ++turn;
    if (q.length < 2) { box.innerHTML = popular; return; }
    try {
      const r = await api(`/api/search?q=${encodeURIComponent(q)}`);
      if (mine !== turn) return;
      const groups = r.collections.length
        ? `<ul class="chips">${r.collections.map((c) => `<li><a class="chip" href="${esc(c.url)}">${esc(c.title)}</a></li>`).join('')}</ul>` : '';
      const items = r.products.length
        ? `<div class="finder__grid">${r.products.map((p) => `<a href="${esc(p.url)}"><img src="${esc(p.image)}" alt="" width="180" height="240"><span>${esc(p.title)}</span><b>${p.soon ? 'Price coming soon' : p.inStock ? rupees(p.price) : 'Sold out'}</b></a>`).join('')}</div>
           <a class="link" href="/search?q=${encodeURIComponent(q)}">See all ${r.total} ${r.total === 1 ? 'result' : 'results'}</a>`
        : `<p>Nothing found for “${esc(q)}”. Try a shorter word or a colour.</p>${popular}`;
      box.innerHTML = groups + items;
    } catch { /* the full search page still works on Enter */ }
  }, 180);

  input.addEventListener('input', run);
  form.addEventListener('submit', (e) => { if (!input.value.trim()) e.preventDefault(); });
  $('#search').addEventListener('opened', () => { input.focus(); input.select(); });
}

/* ---------- Seen recently ---------- */

export async function initRecent(currentId) {
  const seen = store.get('seen', []);
  store.set('seen', [currentId, ...seen.filter((x) => x !== currentId)].slice(0, 13));
  const box = $('[data-recent]');
  const others = seen.filter((x) => x !== currentId).slice(0, 10);
  if (!box || !others.length) return;
  try {
    const { markup, ids } = await api(`/api/cards?ids=${others.map(encodeURIComponent).join(',')}`);
    if (!ids.length) return;
    $('[data-track]', box).innerHTML = markup;
    box.hidden = false;
    wish.paint();
  } catch { /* an extra, fine to leave out */ }
}

/* ---------- Small forms: newsletter, questions, reviews, contact, account ---------- */

export { icon };
