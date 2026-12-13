/**
 * Starter products so the shop can be tried before your clothes go in.
 * Every one is marked "sample". Replace or delete them in the admin page.
 */
const COLOURS = {
  Indigo: '#2b2a8f',
  Marigold: '#e79a12',
  Rose: '#c8456b',
  Emerald: '#0d6b4f',
  Ivory: '#e9e2d0',
  Wine: '#6b1730',
  Black: '#25222e',
  Teal: '#0f6f7c',
  Rust: '#b4512a',
  Lilac: '#a796d8',
  Sky: '#7fb2dc',
  Mint: '#9fcdb4',
};

const FULL = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const FREE = ['Free Size'];

// [name, category, price, price before discount, colours, tags, sizes, stock note]
const ROWS = [
  ['Suit Set 01', 'suit-sets', 1499, 1999, ['Wine', 'Emerald', 'Indigo'], ['best', 'trending', 'festive'], FULL, ''],
  ['Kurta Set 01', 'kurta-sets', 899, null, ['Marigold', 'Ivory'], ['best', 'everyday'], FULL, ''],
  ['Gown 01', 'gowns', 2199, 2799, ['Teal', 'Black'], ['best', 'wedding'], FULL, ''],
  ['Saree 01', 'sarees', 1299, null, ['Rust', 'Indigo'], ['best', 'festive'], FREE, ''],
  ['Lehenga 01', 'lehengas', 2999, 3999, ['Rose', 'Wine'], ['best', 'trending', 'wedding'], FULL, 'low'],
  ['Co-ord 01', 'co-ords', 1199, null, ['Lilac', 'Mint'], ['best', 'new', 'everyday'], FULL, ''],
  ['Indo-Western 01', 'indo-western', 1799, 2299, ['Black', 'Sky'], ['best', 'festive'], FULL, ''],
  ['Suit Set 02', 'suit-sets', 1699, null, ['Ivory', 'Rose'], ['best', 'trending', 'wedding'], FULL, ''],
  ['Kurta Set 02', 'kurta-sets', 799, 999, ['Sky', 'Lilac'], ['best', 'everyday'], FULL, ''],
  ['Gown 02', 'gowns', 2499, null, ['Emerald'], ['best', 'wedding', 'trending'], FULL, 'out'],
  ['Saree 02', 'sarees', 1599, 1899, ['Teal', 'Marigold'], ['trending', 'festive'], FREE, ''],
  ['Lehenga 02', 'lehengas', 3499, null, ['Indigo', 'Marigold'], ['trending', 'wedding'], FULL, ''],
  ['Co-ord 02', 'co-ords', 1099, 1399, ['Rust', 'Black'], ['trending', 'everyday'], FULL, ''],
  ['Indo-Western 02', 'indo-western', 1899, null, ['Wine'], ['trending', 'festive', 'new'], FULL, 'low'],
  ['Suit Set 03', 'suit-sets', 1399, null, ['Mint', 'Sky'], ['new', 'everyday'], FULL, ''],
  ['Kurta Set 03', 'kurta-sets', 949, null, ['Rose', 'Teal'], ['new', 'everyday'], FULL, ''],
  ['Gown 03', 'gowns', 2299, 2699, ['Lilac', 'Indigo'], ['new', 'wedding'], FULL, ''],
  ['Saree 03', 'sarees', 1199, null, ['Ivory', 'Emerald'], ['new', 'festive'], FREE, ''],
  ['Lehenga 03', 'lehengas', 3299, 3799, ['Teal', 'Rust'], ['new', 'wedding', 'festive'], FULL, ''],
  ['Co-ord 03', 'co-ords', 999, null, ['Marigold', 'Wine'], ['new', 'everyday'], FULL, ''],
  ['Indo-Western 03', 'indo-western', 1999, null, ['Emerald', 'Lilac'], ['new', 'festive'], FULL, ''],
  ['Suit Set 04', 'suit-sets', 1899, 2399, ['Black', 'Marigold'], ['trending', 'festive', 'new'], FULL, ''],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const stockFor = (sizes, row, col, note) =>
  Object.fromEntries(
    sizes.map((size, i) => {
      if (note === 'out') return [size, 0];
      if (note === 'low') return [size, i % 3 === 1 ? 2 : 1];
      // Leave one size empty here and there so the "sold out" state can be seen.
      return [size, sizes.length > 1 && (i + row + col) % 7 === 0 ? 0 : 8 + ((i * 3 + row + col) % 7)];
    }),
  );

export const sampleProducts = () =>
  ROWS.map(([title, category, price, compareAt, colours, tags, sizes, note], row) => ({
    id: `p${String(row + 1).padStart(3, '0')}`,
    handle: slug(title),
    title,
    status: 'active',
    sample: true,
    categories: [category],
    tags,
    price,
    compareAt,
    description:
      'This is sample text. Write two or three lines about the fabric, the work on it, how it fits and what comes in the set.',
    details: [
      { label: 'Fabric', value: 'Add the fabric' },
      { label: 'Work', value: 'Add the embroidery or print' },
      { label: 'In the set', value: 'List every piece' },
      { label: 'Length', value: 'Add the length in inches' },
      { label: 'Care', value: 'Add washing instructions' },
      { label: 'Model', value: 'Add the model’s height and the size worn' },
    ],
    sizes,
    colors: colours.map((name, col) => ({
      name,
      hex: COLOURS[name],
      images: [],
      stock: stockFor(sizes, row, col, note),
    })),
    createdAt: new Date(Date.UTC(2026, 11, 1) - row * 36e5 * 7 + (tags.includes('new') ? 864e6 : 0)).toISOString(),
  }));
