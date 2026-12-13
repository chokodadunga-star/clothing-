import { $, $$, api, later, store, toast } from './core.js';
import { wish } from './ui.js';

/** Collection and search pages: filters, sorting, layouts and Load more, without reloading the page. */
export function initListing() {
  const root = $('[data-listing]');
  const form = $('[data-filters]', root);
  const grid = $('[data-grid]', root);
  const sort = $('[data-sort]', root);
  const more = $('[data-more]', root);
  const side = $('.listing__side', root);
  const path = root.dataset.path;
  let page = 1;
  let turn = 0;

  /* ---------- Price slider ---------- */

  const range = $('[data-range]', form);
  const lo = $('[data-lo]', range);
  const hi = $('[data-hi]', range);
  const min = form.elements.min;
  const max = form.elements.max;
  const floor = Number(range.dataset.min);
  const ceil = Number(range.dataset.max);
  const paintRange = () => {
    const span = Math.max(1, ceil - floor);
    range.style.setProperty('--a', `${((lo.value - floor) / span) * 100}%`);
    range.style.setProperty('--b', `${((hi.value - floor) / span) * 100}%`);
    // When both handles meet at the top end, keep the lower one reachable.
    lo.style.zIndex = Number(lo.value) > (floor + ceil) / 2 ? 2 : 1;
  };
  const fromSlider = (e) => {
    if (Number(lo.value) > Number(hi.value)) { if (e.target === lo) lo.value = hi.value; else hi.value = lo.value; }
    min.value = Number(lo.value) === floor ? '' : lo.value;
    max.value = Number(hi.value) === ceil ? '' : hi.value;
    paintRange();
  };
  const fromBoxes = () => { lo.value = min.value || floor; hi.value = max.value || ceil; paintRange(); };
  lo.addEventListener('input', fromSlider);
  hi.addEventListener('input', fromSlider);
  paintRange();

  /* ---------- Loading results ---------- */

  const params = () => {
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (v !== '') p.append(k, v);
    if (sort.value !== 'featured') p.set('sort', sort.value);
    return p;
  };

  const load = async ({ append = false } = {}) => {
    const mine = ++turn;
    const p = params();
    const shown = p.toString();
    page = append ? page + 1 : 1;
    p.set('part', '1');
    p.set('page', page);
    grid.classList.add('is-loading');
    more.disabled = true;
    try {
      const r = await api(`${path}?${p}`);
      if (mine !== turn) return;
      if (append) grid.insertAdjacentHTML('beforeend', r.cards); else grid.innerHTML = r.cards;
      $('[data-total]', root).textContent = `${r.total} ${r.total === 1 ? 'style' : 'styles'}`;
      $('[data-chips]', root).innerHTML = r.chips;
      $('[data-apply]', form).textContent = `Show ${r.total} ${r.total === 1 ? 'style' : 'styles'}`;
      $('[data-empty]', root).hidden = r.total > 0;
      more.hidden = !r.more;
      history.replaceState(history.state, '', shown ? `${path}?${shown}` : path);
      wish.paint();
    } catch (err) {
      if (append) page -= 1;
      toast(err.message);
    } finally {
      if (mine === turn) { grid.classList.remove('is-loading'); more.disabled = false; }
    }
  };
  const soon = later(load, 260);

  form.addEventListener('input', (e) => { if (e.target === min || e.target === max) fromBoxes(); soon(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); side.classList.remove('is-open'); load(); });
  sort.addEventListener('change', () => load());
  more.addEventListener('click', async () => {
    const before = grid.children.length;
    await load({ append: true });
    grid.children[before]?.querySelector('.card__title a')?.focus({ preventScroll: true });
  });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-unset]');
    if (!b) return;
    const { unset, value } = b.dataset;
    if (unset === 'all') $$('input[type="checkbox"]', form).forEach((i) => { i.checked = false; });
    if (unset === 'all' || unset === 'price') { min.value = ''; max.value = ''; fromBoxes(); }
    $$(`input[name="${unset}"]`, form).forEach((i) => { if (i.value === value) i.checked = false; });
    load();
  });

  /* ---------- Filters slide in on phones ---------- */

  $('[data-open-filters]', root).addEventListener('click', () => { side.classList.add('is-open'); $('[data-close]', form).focus(); });
  side.addEventListener('click', (e) => { if (e.target === side || e.target.closest('[data-close]')) side.classList.remove('is-open'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') side.classList.remove('is-open'); });

  /* ---------- List, one, two, three, four or five in a row ---------- */

  const choices = () => (innerWidth <= 900 ? ['2', '1', 'list'] : innerWidth <= 1180 ? ['3', '2', 'list'] : ['4', 'list', '2', '3', '5']);
  const paintView = () => {
    const ok = choices();
    const view = ok.includes(store.get('view', '')) ? store.get('view') : ok[0];
    grid.dataset.cols = view;
    $$('[data-view]', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  };
  $$('[data-view]', root).forEach((b) => b.addEventListener('click', () => { store.set('view', b.dataset.view); paintView(); }));
  addEventListener('resize', later(paintView, 120));
  paintView();
}
