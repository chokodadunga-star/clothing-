import { $, $$, calm, esc, openDialog, pageData, toast } from './core.js';
import { cart, openCart } from './cart.js';

/* ---------- Photo gallery: swipe, arrows, small photos, hover zoom ---------- */

function initGallery(root, { zoom }) {
  const track = $('[data-photos]', root);
  const thumbs = $('[data-thumbs]', root);
  const count = $('[data-photo-count]', root);
  const prev = $('[data-photo-prev]', root);
  const next = $('[data-photo-next]', root);
  let images = [];
  let at = 0;

  const mark = () => {
    count.textContent = `${at + 1} / ${images.length}`;
    $$('button', thumbs).forEach((b, i) => {
      if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    const active = thumbs.children[at];
    if (active) {
      // Moves only the strip of small photos, never the page.
      thumbs.scrollTo({ top: active.offsetTop - thumbs.clientHeight / 2 + active.clientHeight / 2, left: active.offsetLeft - thumbs.clientWidth / 2 + active.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' });
    }
  };
  const go = (n, smooth = true) => {
    at = (n + images.length) % images.length;
    track.scrollTo({ left: at * track.clientWidth, behavior: smooth && !calm ? 'smooth' : 'instant' });
    mark();
  };

  track.addEventListener('scroll', () => {
    const n = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (n !== at && n >= 0 && n < images.length) { at = n; mark(); }
  }, { passive: true });
  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
  });
  thumbs.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) go([...thumbs.children].indexOf(b));
  });

  if (zoom) {
    track.addEventListener('click', (e) => {
      const b = e.target.closest('[data-zoom]');
      if (b) zoom(images, Number(b.dataset.zoom), (i) => go(i, false));
    });
    track.addEventListener('pointermove', (e) => {
      const img = e.pointerType === 'mouse' && innerWidth > 900 && e.target.closest('.gallery__photo')?.firstElementChild;
      if (!img) return;
      const r = e.target.closest('.gallery__photo').getBoundingClientRect();
      img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
      img.style.transform = 'scale(1.9)';
    });
    track.addEventListener('pointerout', (e) => {
      const img = e.target.closest('.gallery__photo')?.firstElementChild;
      if (img) img.style.transform = '';
    });
  }

  return {
    show(list, { redraw = true } = {}) {
      images = list;
      if (redraw) {
        track.innerHTML = list.map((im, i) => `<button type="button" class="gallery__photo" data-zoom="${i}" aria-label="Open photo ${i + 1} larger"><img src="${esc(im.src)}" alt="${esc(im.alt)}" width="900" height="1200" draggable="false"></button>`).join('');
      }
      thumbs.innerHTML = list.map((im, i) => `<button type="button" aria-label="Photo ${i + 1}"><img src="${esc(im.src)}" alt="" width="78" height="104"></button>`).join('');
      const many = list.length > 1;
      [prev, next, count].forEach((el) => { el.hidden = !many; });
      thumbs.hidden = !many;
      go(0, false);
    },
  };
}

/* ---------- Full-screen photos: wheel, pinch, double tap and drag ---------- */

function lightbox() {
  const box = $('#lightbox');
  if (!box) return null;
  const stage = $('[data-lb-stage]', box);
  const img = $('[data-lb-img]', box);
  const label = $('[data-lb-count]', box);
  let images = [];
  let at = 0;
  let z = 1;
  let x = 0;
  let y = 0;
  let back = null;

  const paint = () => {
    const limX = Math.max(0, (img.clientWidth * z - innerWidth) / 2);
    const limY = Math.max(0, (img.clientHeight * z - innerHeight) / 2);
    x = Math.min(limX, Math.max(-limX, x));
    y = Math.min(limY, Math.max(-limY, y));
    img.style.setProperty('--z', z);
    img.style.setProperty('--x', `${x}px`);
    img.style.setProperty('--y', `${y}px`);
    stage.classList.toggle('is-zoomed', z > 1);
  };
  const scale = (to, cx = innerWidth / 2, cy = innerHeight / 2) => {
    const next = Math.min(5, Math.max(1, to));
    const k = next / z;
    x = (x - (cx - innerWidth / 2)) * k + (cx - innerWidth / 2);
    y = (y - (cy - innerHeight / 2)) * k + (cy - innerHeight / 2);
    z = next;
    if (z === 1) { x = 0; y = 0; }
    paint();
  };
  const go = (n) => {
    at = (n + images.length) % images.length;
    img.src = images[at].src;
    img.alt = images[at].alt;
    label.textContent = `${at + 1} / ${images.length}`;
    z = 1; x = 0; y = 0;
    paint();
  };

  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lb]');
    if (!b) return;
    ({ in: () => scale(z * 1.6), out: () => scale(z / 1.6), prev: () => go(at - 1), next: () => go(at + 1) })[b.dataset.lb]();
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(at + 1);
    if (e.key === 'ArrowLeft') go(at - 1);
    if (e.key === '+' || e.key === '=') scale(z * 1.4);
    if (e.key === '-') scale(z / 1.4);
  });
  box.addEventListener('close', () => back?.(at));
  stage.addEventListener('wheel', (e) => { e.preventDefault(); scale(z * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); }, { passive: false });

  const touch = new Map();
  let start = null;
  let lastTap = 0;
  const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    touch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.classList.add('is-moving');
    start = { x: e.clientX, y: e.clientY, px: x, py: y, z, gap: touch.size === 2 ? gap() : 0, moved: false };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!touch.has(e.pointerId) || !start) return;
    touch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touch.size === 2 && start.gap) {
      start.moved = true;
      const [a, b] = [...touch.values()];
      scale(start.z * (gap() / start.gap), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (touch.size === 1) {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) > 6) start.moved = true;
      if (z > 1) { x = start.px + dx; y = start.py + dy; paint(); }
    }
  });
  const end = (e) => {
    if (!touch.delete(e.pointerId) || !start) return;
    stage.classList.remove('is-moving');
    if (touch.size) { start = null; return; }
    const dx = e.clientX - start.x;
    if (e.type === 'pointerup') {
      if (z === 1 && start.moved && Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1));
      else if (!start.moved) {
        const quick = e.timeStamp - lastTap < 320;
        if (e.pointerType === 'mouse' || quick) scale(z > 1 ? 1 : 2.5, e.clientX, e.clientY);
        lastTap = quick ? 0 : e.timeStamp;
      }
    }
    start = null;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  return (list, index, onClose) => {
    images = list;
    back = onClose;
    openDialog('lightbox');
    go(index);
    $$('[data-lb="prev"], [data-lb="next"]', box).forEach((b) => { b.hidden = list.length < 2; });
  };
}

/* ---------- Colour, size, quantity, add to cart, buy now ---------- */

export function initProduct(root, { quick = false } = {}) {
  const product = quick ? pageData('quick-data', root) : pageData('product-data');
  const form = $('[data-buy]', root);
  if (!form) {
    // No price yet, so there is nothing to choose. Photos and sharing still work.
    const want = new URLSearchParams(location.search).get('color');
    const colour = product.colors.find((c) => c.slug === want) || product.colors[0];
    initGallery($('[data-gallery]', root), { zoom: quick ? null : lightbox() }).show(colour.images, { redraw: false });
    if (!quick) initExtras(root, product);
    return;
  }
  const gallery = initGallery($('[data-gallery]', root), { zoom: quick ? null : lightbox() });
  const group = $('[data-size-group]', form);
  const error = $('[data-size-error]', form);
  const stockLine = $('[data-stock]', form);
  const qty = $('[data-qty]', form);
  const addBtn = $('[data-add]', form);
  const buyBtn = $('[data-buy-now]', form);
  const bar = quick ? null : $('[data-bar]');

  const colour = () => product.colors.find((c) => c.slug === $('[data-colour]:checked', form).value);
  const size = () => $('[data-size]:checked', form)?.value || '';

  const fail = (message) => {
    error.textContent = message;
    error.hidden = !message;
    group.classList.toggle('is-wrong', Boolean(message));
  };

  const refresh = () => {
    const c = colour();
    const s = size();
    const left = s ? c.stock[s] : 0;
    const max = Math.min(10, s ? Math.max(1, left) : 10);
    $('[data-size-name]', form).textContent = s || 'choose one';
    stockLine.textContent = s && left <= 3 ? `Only ${left} left in this size` : '';
    qty.max = max;
    qty.value = Math.min(max, Math.max(1, Math.trunc(Number(qty.value)) || 1));
    $('[data-step="-1"]', form).disabled = Number(qty.value) <= 1;
    $('[data-step="1"]', form).disabled = Number(qty.value) >= max;
    addBtn.disabled = !c.inStock;
    addBtn.textContent = c.inStock ? 'Add to cart' : `Sold out in ${c.name}`;
    buyBtn.hidden = !c.inStock;
    if (bar) {
      $('[data-bar-choice]', bar).textContent = `${c.name}, ${s || 'choose a size'}`;
      $('[data-bar-img]', bar).src = c.images[0].src;
      const b = $('[data-bar-add]', bar);
      b.disabled = !c.inStock;
      b.textContent = c.inStock ? 'Add to cart' : 'Sold out';
    }
  };

  const changeColour = () => {
    const c = colour();
    const had = size();
    $('[data-colour-name]', form).textContent = c.name;
    for (const pick of $$('[data-size-pick]', form)) {
      const left = c.stock[pick.dataset.sizePick];
      const input = $('input', pick);
      pick.classList.toggle('is-out', !left);
      input.disabled = !left;
      if (!left) input.checked = false;
      $('[data-size-out]', pick).textContent = left ? '' : ', sold out';
    }
    if (product.sizes.length === 1 && c.stock[product.sizes[0]]) $('[data-size]', form).checked = true;
    fail(had && !size() && c.inStock ? `${had} is sold out in ${c.name}. Choose another size.` : '');
    gallery.show(c.images);
    if (quick) {
      $('[data-full-link]', root).href = `${product.url}?color=${c.slug}`;
    } else {
      const url = new URL(location.href);
      url.searchParams.set('color', c.slug);
      history.replaceState(history.state, '', url);
    }
    refresh();
  };

  const chosen = () => {
    if (!size()) {
      fail('Choose a size first.');
      group.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
      $('[data-size]:not(:disabled)', form)?.focus({ preventScroll: true });
      // Restart the nudge each time the button is pressed.
      group.classList.remove('is-wrong');
      requestAnimationFrame(() => group.classList.add('is-wrong'));
      return null;
    }
    return { id: product.id, color: colour().slug, size: size(), qty: Number(qty.value) };
  };

  form.addEventListener('change', (e) => {
    if (e.target.matches('[data-colour]')) changeColour();
    else { if (e.target.matches('[data-size]')) fail(''); refresh(); }
  });
  $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => { qty.value = Number(qty.value) + Number(b.dataset.step); refresh(); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const item = chosen();
    if (!item) return;
    cart.add(item);
    if (quick) $('#quick').close();
    openCart(`${product.title}, size ${item.size}, added`);
  });
  buyBtn.addEventListener('click', () => {
    const item = chosen();
    if (item) location.href = `/checkout?buy=${encodeURIComponent([item.id, item.color, item.size, item.qty].join('|'))}`;
  });

  gallery.show(colour().images, { redraw: false });
  refresh();
  if (quick) return;

  /* The bar at the bottom shows whenever the main button is off the screen. */
  $('[data-bar-add]', bar).addEventListener('click', () => form.requestSubmit());
  new IntersectionObserver(([entry]) => {
    const on = !entry.isIntersecting;
    bar.classList.toggle('is-on', on);
    bar.inert = !on;
    document.body.classList.toggle('bar-on', on);
  }, { rootMargin: '-60px 0px 0px' }).observe($('.buy__row', form));

  initExtras(root, product);
}

/** Sharing and sorting reviews. */
function initExtras(root, product) {
  $('[data-share]', root).addEventListener('click', async () => {
    const link = { title: product.title, url: location.href };
    try {
      if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share(link);
      else { await navigator.clipboard.writeText(link.url); toast('Link copied'); }
    } catch (err) {
      if (err.name !== 'AbortError') toast('Copy the link from your browser’s address bar.');
    }
  });

  $('[data-review-sort]')?.addEventListener('change', (e) => {
    const list = $('[data-review-list]');
    const rank = { new: (a, b) => b.dataset.at.localeCompare(a.dataset.at), high: (a, b) => b.dataset.stars - a.dataset.stars, low: (a, b) => a.dataset.stars - b.dataset.stars };
    list.append(...$$('.review', list).sort(rank[e.target.value]));
  });
}
