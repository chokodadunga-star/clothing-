/**
 * Starter products so the shop can be tried before your clothes go in.
 * Every one is marked "sample". Replace or delete them in the admin page.
 */
const COLOURS = {
  Black: '#26252e',
  White: '#ecebe8',
  Navy: '#25335f',
  Charcoal: '#4d5059',
  Grey: '#9a9ca3',
  Olive: '#5f6638',
  Maroon: '#6d202e',
  Beige: '#cbb592',
  Cream: '#e6dcc3',
  Sky: '#8db2d6',
  Brown: '#6d4b35',
  Forest: '#1f4f3c',
  Sage: '#8fa287',
  Mustard: '#cf9a2e',
  Indigo: '#3b4c7c',
  'Light blue': '#7d9bc2',
  'Dark mix': '#26252e',
  'Light mix': '#d8d3c7',
};

const TOP = ['S', 'M', 'L', 'XL', 'XXL'];
const PLUS = ['3XL', '4XL', '5XL'];
const ONE = ['Free Size'];
const WAIST = ['28', '30', '32', '34', '36', '38'];

// [name, category, price, price before discount, colours, labels, sizes, stock note, drawing]
const ROWS = [
  ['Plain T-shirt 01', 'plain-t-shirts', 399, 599, ['Black', 'White', 'Olive'], ['best', 'trending', 'weekend'], TOP],
  ['Oxford Shirt 01', 'oxford-shirts', 1099, 1499, ['Sky', 'White', 'Navy'], ['best', 'office'], TOP],
  ['Cargo Pants 01', 'cargo-pants', 1399, 1799, ['Olive', 'Beige', 'Black'], ['best', 'trending', 'weekend'], WAIST],
  ['Oversized T-shirt 01', 'oversized-t-shirts', 599, 799, ['Cream', 'Black', 'Sage'], ['best', 'trending', 'weekend'], TOP],
  ['Hoodie 01', 'winterwear', 1499, 1999, ['Charcoal', 'Maroon'], ['best', 'weekend'], TOP],
  ['Polo T-shirt 01', 'polo-t-shirts', 699, null, ['Navy', 'Forest', 'White'], ['best', 'office'], TOP],
  ['Jeans 01', 'jeans', 1499, null, ['Indigo', 'Light blue', 'Black'], ['best', 'weekend'], WAIST],
  ['Linen Shirt 01', 'linen-shirts', 1299, 1599, ['Beige', 'Sky'], ['best', 'weekend', 'office'], TOP],
  ['Chinos 01', 'chinos', 1199, 1499, ['Beige', 'Navy', 'Olive'], ['best', 'office'], WAIST],
  ['T-shirt Combo 01', 'combos', 999, 1497, ['Dark mix', 'Light mix'], ['best', 'weekend'], TOP, '', 'pack'],

  ['Printed T-shirt 01', 'printed-t-shirts', 499, null, ['White', 'Mustard', 'Black'], ['new', 'weekend'], TOP],
  ['Korean Pants 01', 'korean-pants', 1299, null, ['Black', 'Grey', 'Beige'], ['new', 'trending', 'weekend'], TOP],
  ['Flannel Shirt 01', 'flannel-shirts', 1199, 1499, ['Maroon', 'Forest'], ['new', 'weekend'], TOP],
  ['Jacket 01', 'winterwear', 2499, 2999, ['Black', 'Olive'], ['new', 'trending'], TOP, '', 'jacket.quilt'],
  ['Satin Shirt 01', 'satin-shirts', 1199, null, ['Maroon', 'Black'], ['new'], TOP],
  ['Airy Cotton Trousers 01', 'airy-cotton-trousers', 999, 1299, ['Cream', 'Sage'], ['new', 'weekend'], TOP],
  ['Sweatshirt 01', 'winterwear', 1199, null, ['Grey', 'Navy'], ['new', 'weekend'], TOP, '', 'sweat'],
  ['Corduroy Shirt 01', 'corduroy-shirts', 1399, null, ['Brown', 'Olive'], ['new'], TOP],
  ['Pinstripe Trousers 01', 'pinstripe-trousers', 1499, 1899, ['Charcoal', 'Navy'], ['new', 'office'], WAIST],
  ['Co-ord Combo 01', 'combos', 1799, 2299, ['Sage', 'Beige'], ['new', 'weekend'], TOP, '', 'set'],

  ['Regular Fit T-shirt 01', 'regular-fit-t-shirts', 449, null, ['Grey', 'Maroon', 'Navy'], ['weekend'], TOP],
  ['Active T-shirt 01', 'active-t-shirts', 549, 699, ['Black', 'Sky'], ['weekend'], TOP],
  ['Plus Size T-shirt 01', 'plus-size-t-shirts', 599, null, ['Navy', 'Black'], ['weekend'], PLUS],
  ['Full Sleeve T-shirt 01', 'full-sleeve-t-shirts', 649, null, ['Olive', 'Cream'], ['weekend'], TOP],
  ['Plain Shirt 01', 'plain-shirts', 899, 1199, ['White', 'Black', 'Sky'], ['office'], TOP],
  ['Trousers 01', 'trousers', 1099, null, ['Grey', 'Black'], ['office'], WAIST],
  ['Formal Pants 01', 'formal-pants', 1299, 1599, ['Black', 'Navy'], ['office'], WAIST],
  ['Pyjamas 01', 'pyjamas', 699, 899, ['Navy', 'Forest'], ['weekend'], TOP],
  ['Sweater 01', 'winterwear', 1599, null, ['Cream', 'Forest'], ['office'], TOP, '', 'long.knit'],
  ['Hoodie 02', 'winterwear', 1699, null, ['Black', 'Beige'], ['weekend'], TOP, 'low'],
  ['Jacket 02', 'winterwear', 2299, null, ['Navy'], ['trending'], TOP, 'out', 'jacket'],
  ['Polo Combo 01', 'combos', 1299, 1598, ['Dark mix', 'Light mix'], ['office'], TOP, '', 'polopack'],
  ['Socks 01', 'socks', 149, 199, ['Black', 'Grey', 'White'], ['weekend'], ONE],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const stockFor = (sizes, row, col, note) =>
  Object.fromEntries(
    sizes.map((size, i) => {
      if (note === 'out') return [size, 0];
      if (note === 'low') return [size, i % 3 === 1 ? 2 : 1];
      // Leave one size empty here and there so the "sold out" state can be seen.
      return [size, (i + row + col) % 8 === 0 ? 0 : 8 + ((i * 3 + row + col) % 7)];
    }),
  );

export const sampleProducts = () =>
  ROWS.map(([title, category, price, compareAt, colours, tags, sizes, note = '', art = ''], row) => ({
    id: `p${String(row + 1).padStart(3, '0')}`,
    handle: slug(title),
    title,
    status: 'active',
    sample: true,
    ...(art ? { art } : {}),
    categories: [category],
    tags,
    price,
    compareAt,
    description: 'This is sample text. Write two or three lines about the fabric, how it fits and what to wear it with.',
    details: [
      { label: 'Fabric', value: 'Add the fabric' },
      { label: 'Fit', value: 'Slim, regular or oversized' },
      { label: 'Neck or collar', value: 'Add the neck or collar style' },
      { label: 'In the pack', value: 'List every piece' },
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
