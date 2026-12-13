import { slugify, toPaise, isHex } from './util.js';

const SHOTS = ['Front', 'Back', 'Close-up', 'Full length'];

const placeholderShots = (p, color) =>
  SHOTS.map((label, i) => ({
    src: `/art/product/${p.id}-${slugify(color.name)}.svg?c=${color.hex.slice(1)}&shot=${i + 1}&label=${encodeURIComponent(`Photo ${i + 1}: ${label.toLowerCase()}`)}`,
    alt: `${p.title} in ${color.name}, sample image ${i + 1}`,
    placeholder: true,
  }));

/** Turns a stored product into everything a page needs, with prices in paise. */
export function present(p, reviews = []) {
  const colors = (p.colors || []).map((c) => {
    const hex = isHex(c.hex) ? c.hex : '#8a86a0';
    const color = { name: c.name, hex, slug: slugify(c.name) };
    const images = (c.images || []).length
      ? c.images.map((src, i) => ({ src, alt: `${p.title} in ${c.name}, photo ${i + 1}` }))
      : placeholderShots(p, { ...c, hex });
    const stock = Object.fromEntries((p.sizes || []).map((s) => [s, Math.max(0, Math.trunc(Number(c.stock?.[s]) || 0))]));
    return { ...color, images, stock, inStock: Object.values(stock).some((n) => n > 0) };
  });
  const price = toPaise(p.price);
  const compareAt = Number(p.compareAt) > Number(p.price) ? toPaise(p.compareAt) : null;
  const mine = reviews.filter((r) => r.productId === p.id && r.status === 'approved');
  return {
    id: p.id,
    handle: p.handle,
    url: `/products/${p.handle}`,
    title: p.title,
    description: p.description || '',
    details: (p.details || []).filter((d) => d.label && d.value),
    categories: p.categories || [],
    tags: p.tags || [],
    sizes: p.sizes || [],
    colors,
    price,
    compareAt,
    off: compareAt ? Math.round((1 - price / compareAt) * 100) : 0,
    inStock: colors.some((c) => c.inStock),
    createdAt: p.createdAt || '',
    sample: Boolean(p.sample),
    rating: mine.length ? { count: mine.length, avg: mine.reduce((a, r) => a + r.stars, 0) / mine.length } : null,
  };
}

export function listProducts(db) {
  const reviews = db.get('reviews');
  return db.get('products').filter((p) => p.status === 'active').map((p) => present(p, reviews));
}

export const findProduct = (db, handle) => listProducts(db).find((p) => p.handle === handle) || null;

export function collectionList(db) {
  return db.get('settings').collections;
}

export function inCollection(p, c) {
  switch (c.rule) {
    case 'all': return true;
    case 'tag': return p.tags.includes(c.value);
    case 'maxPrice': return p.price <= toPaise(c.value);
    default: return p.categories.includes(c.handle);
  }
}

export function findCollection(db, handle) {
  return collectionList(db).find((c) => c.handle === handle) || null;
}

/* ---------- Sorting and filtering ---------- */

export const SORTS = [
  ['featured', 'Featured'],
  ['best', 'Best selling'],
  ['new', 'Newest first'],
  ['old', 'Oldest first'],
  ['price-up', 'Price, low to high'],
  ['price-down', 'Price, high to low'],
  ['az', 'Name, A to Z'],
  ['za', 'Name, Z to A'],
];

function soldCounts(db) {
  const sold = new Map();
  for (const o of db.get('orders')) {
    if (['cancelled', 'expired', 'pending_payment'].includes(o.status)) continue;
    for (const l of o.items) sold.set(l.productId, (sold.get(l.productId) || 0) + l.qty);
  }
  return sold;
}

export function sortProducts(db, list, sort) {
  const by = {
    new: (a, b) => b.createdAt.localeCompare(a.createdAt),
    old: (a, b) => a.createdAt.localeCompare(b.createdAt),
    'price-up': (a, b) => a.price - b.price,
    'price-down': (a, b) => b.price - a.price,
    az: (a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }),
    za: (a, b) => b.title.localeCompare(a.title, 'en', { numeric: true }),
  };
  if (sort === 'best') {
    const sold = soldCounts(db);
    const score = (p) => (sold.get(p.id) || 0) * 10 + (p.tags.includes('best') ? 1 : 0);
    return [...list].sort((a, b) => score(b) - score(a));
  }
  return by[sort] ? [...list].sort(by[sort]) : list;
}

const many = (q, key) => q.getAll(key).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);

export function readFilters(q) {
  const money = (key) => (q.get(key) !== null && q.get(key) !== '' && Number.isFinite(Number(q.get(key))) ? Math.max(0, Number(q.get(key))) : null);
  return {
    stock: many(q, 'stock').filter((v) => v === 'in' || v === 'out'),
    sizes: many(q, 'size'),
    colors: many(q, 'color'),
    min: money('min'),
    max: money('max'),
    sort: SORTS.some(([id]) => id === q.get('sort')) ? q.get('sort') : 'featured',
  };
}

export function facets(list) {
  const count = (pick) => {
    const m = new Map();
    for (const p of list) for (const key of new Set(pick(p))) m.set(key, (m.get(key) || 0) + 1);
    return m;
  };
  const order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', 'Free Size'];
  const rank = (s) => (order.indexOf(s) < 0 ? 99 : order.indexOf(s));
  const hexes = new Map(list.flatMap((p) => p.colors.map((c) => [c.slug, c])));
  const prices = list.map((p) => p.price / 100);
  return {
    inStock: list.filter((p) => p.inStock).length,
    outOfStock: list.filter((p) => !p.inStock).length,
    sizes: [...count((p) => p.sizes)].sort((a, b) => rank(a[0]) - rank(b[0])),
    colors: [...count((p) => p.colors.map((c) => c.slug))]
      .map(([slug, n]) => ({ slug, n, name: hexes.get(slug).name, hex: hexes.get(slug).hex }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    minPrice: prices.length ? Math.floor(Math.min(...prices)) : 0,
    maxPrice: prices.length ? Math.ceil(Math.max(...prices)) : 0,
  };
}

export function applyFilters(list, f) {
  return list.filter((p) => {
    if (f.stock.length === 1 && (f.stock[0] === 'in') !== p.inStock) return false;
    if (f.min !== null && p.price < toPaise(f.min)) return false;
    if (f.max !== null && p.price > toPaise(f.max)) return false;
    const colors = f.colors.length ? p.colors.filter((c) => f.colors.includes(c.slug)) : p.colors;
    if (!colors.length) return false;
    // A size only counts when that size can actually be bought in one of the chosen colours.
    if (f.sizes.length && !colors.some((c) => f.sizes.some((s) => c.stock[s] > 0))) return false;
    return true;
  });
}

/* ---------- Search ---------- */

export function searchProducts(db, query) {
  const words = String(query || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 8);
  if (!words.length) return [];
  const titles = new Map(collectionList(db).map((c) => [c.handle, c.title.toLowerCase()]));
  const stem = (w) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w);
  return listProducts(db)
    .map((p) => {
      const title = p.title.toLowerCase();
      const group = p.categories.map((c) => titles.get(c) || c).join(' ');
      const rest = [p.tags.join(' '), p.colors.map((c) => c.name).join(' '), p.details.map((d) => d.value).join(' '), p.description]
        .join(' ')
        .toLowerCase();
      let score = 0;
      for (const w of words) {
        const s = stem(w);
        if (title.includes(s)) score += 5;
        else if (group.includes(s)) score += 3;
        else if (rest.includes(s)) score += 1;
        else return null;
      }
      return { p, score: score + (p.inStock ? 0.5 : 0) };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}
