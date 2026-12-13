import { defaultPages } from './pages.js';

/*
 * Collections.
 * rule "category" lists the products ticked for it, plus everything in the categories inside it.
 * "parent" puts one category inside another, and the menu builds its dropdowns from that.
 * A category with a "value" also shows the products of that other category.
 */
const category = (handle, title, parent, description, value = '') => ({ handle, title, parent, description, image: '', rule: 'category', value });
const label = (handle, title, value, description) => ({ handle, title, parent: '', description, image: '', rule: 'tag', value });

const collections = () => [
  category('topwear', 'Topwear', '', 'T-shirts, shirts and polos for every day of the week.'),

  category('t-shirts', 'T-shirts', 'topwear', 'Plain, printed, oversized and more.'),
  category('plain-t-shirts', 'Plain T-shirts', 't-shirts', 'One colour, no print, easy to match.'),
  category('printed-t-shirts', 'Printed T-shirts', 't-shirts', 'Graphics and patterns for when plain won’t do.'),
  category('active-t-shirts', 'Active T-shirts', 't-shirts', 'Light T-shirts for the gym, a run or a hot commute.'),
  category('regular-fit-t-shirts', 'Regular Fit T-shirts', 't-shirts', 'The classic cut, not tight and not loose.'),
  category('oversized-t-shirts', 'Oversized T-shirts', 't-shirts', 'Dropped shoulders and a roomy cut.'),
  category('polo-t-shirts', 'Polo T-shirts', 't-shirts', 'A collar and a few buttons. Smart without the effort.'),
  category('plus-size-t-shirts', 'Plus Size T-shirts', 't-shirts', 'Sizes from 3XL up, cut with room to move.'),
  category('full-sleeve-t-shirts', 'Full Sleeve T-shirts', 't-shirts', 'Long sleeves for cooler days.'),

  category('shirts', 'Shirts', 'topwear', 'From office Oxfords to weekend flannels.'),
  category('plain-shirts', 'Plain Shirts', 'shirts', 'Clean single-colour shirts for work and after.'),
  category('satin-shirts', 'Satin Shirts', 'shirts', 'A soft shine for evenings and parties.'),
  category('flannel-shirts', 'Flannel Shirts', 'shirts', 'Brushed checks to wear open or buttoned.'),
  category('oxford-shirts', 'Oxford Shirts', 'shirts', 'The everyday smart shirt, with a bit of texture.'),
  category('corduroy-shirts', 'Corduroy Shirts', 'shirts', 'Soft ridges, good alone or as a layer.'),
  category('linen-shirts', 'Linen Shirts', 'shirts', 'Light and breathable for warm days.'),

  category('polos', 'Polos', 'topwear', 'Every polo in the shop.', 'polo-t-shirts'),

  category('bottomwear', 'Bottomwear', '', 'Trousers, jeans, cargos and pyjamas.'),
  category('trousers', 'Trousers', 'bottomwear', 'Everyday pairs that go with most things.'),
  category('pyjamas', 'Pyjamas', 'bottomwear', 'Relaxed pairs for home and sleep.'),
  category('airy-cotton-trousers', 'Airy Cotton Trousers', 'bottomwear', 'Loose, light pairs for hot weather.'),
  category('korean-pants', 'Korean Pants', 'bottomwear', 'Wide, straight and easy to style.'),
  category('formal-pants', 'Formal Pants', 'bottomwear', 'Sharp creases for the office and events.'),
  category('chinos', 'Chinos', 'bottomwear', 'Smarter than jeans, softer than formals.'),
  category('pinstripe-trousers', 'Pinstripe Trousers', 'bottomwear', 'Fine vertical lines for a dressed-up look.'),
  category('jeans', 'Jeans', 'bottomwear', 'Denim for any day.'),
  category('cargo-pants', 'Cargo Pants', 'bottomwear', 'Extra pockets for everything you carry.'),

  category('combos', 'Combos', '', 'Packs and matched outfits at one price.'),
  category('winterwear', 'Winterwear', '', 'Hoodies, sweatshirts, sweaters and jackets.'),
  category('socks', 'Socks', '', 'Everyday pairs, plain, striped and colour block.'),

  label('new-arrivals', 'New Arrivals', 'new', 'The latest styles in the shop.'),
  label('best-sellers', 'Best Sellers', 'best', 'A good place to start.'),
  label('trending', 'Trending', 'trending', 'Our picks of the moment.'),
  label('office', 'Office Days', 'office', 'Shirts, polos and trousers for the working week.'),
  label('weekend', 'Weekends', 'weekend', 'Easy pieces for days off.'),
  { handle: 'under-999', title: 'Under ₹999', parent: '', description: 'Good finds for less than a thousand rupees.', image: '', rule: 'maxPrice', value: '999' },
  { handle: 'all', title: 'All Clothing', parent: '', description: 'Everything in the shop.', image: '', rule: 'all', value: '' },
];

/** Starting settings. After the first run these live in data/settings.json and are edited in the admin page. */
export const defaultSettings = () => ({
  brand: {
    name: 'TrendBrand',
    tagline: 'Everyday clothes for men',
    logo: '',
    description: 'Shop men’s T-shirts, shirts, polos, trousers, jeans, cargos, winterwear, socks and combos online, delivered across India.',
  },

  announcements: ['Free delivery across India', 'Buy any 2, save 10% in your cart', 'Cash on delivery available'],

  // A menu link to a category shows the categories inside it as a dropdown.
  menu: [
    { label: 'Topwear', link: '/collections/topwear' },
    { label: 'Bottomwear', link: '/collections/bottomwear' },
    { label: 'Combos', link: '/collections/combos' },
    { label: 'New Arrivals', link: '/collections/new-arrivals' },
    { label: 'Winterwear', link: '/collections/winterwear' },
    { label: 'Socks', link: '/collections/socks' },
  ],

  collections: collections(),

  home: {
    slides: [
      { heading: 'New arrivals are in', text: 'The latest T-shirts, shirts and trousers, ready to order.', button: 'See what’s new', link: '/collections/new-arrivals', image: '', colour: '#2f22c9' },
      { heading: 'Layer up for winter', text: 'Hoodies, sweatshirts, sweaters and jackets for cold days.', button: 'Shop winterwear', link: '/collections/winterwear', image: '', colour: '#0f3d4c' },
      { heading: 'One pick, sorted', text: 'Packs and matched outfits at a single price.', button: 'Shop combos', link: '/collections/combos', image: '', colour: '#7a2e12' },
    ],
    categories: ['t-shirts', 'shirts', 'polos', 'trousers', 'jeans', 'cargo-pants', 'winterwear', 'combos'],
    rows: [
      { title: 'Best Sellers', collection: 'best-sellers', style: 'grid', count: 10 },
      { title: 'New Arrivals', collection: 'new-arrivals', style: 'slider', count: 10 },
      { title: 'Winterwear', collection: 'winterwear', style: 'slider', count: 10 },
      { title: 'Under ₹999', collection: 'under-999', style: 'slider', count: 10 },
    ],
    banners: [
      { heading: 'Shirts for work and after', text: 'Oxford, linen, satin, flannel and corduroy.', link: '/collections/shirts', image: '', colour: '#0f5c55' },
      { heading: 'Trousers for every plan', text: 'Chinos, cargos, Korean pants and jeans.', link: '/collections/bottomwear', image: '', colour: '#8a4b16' },
    ],
    occasions: [
      { heading: 'Office days', link: '/collections/office', image: '', colour: '#23305e' },
      { heading: 'Weekends', link: '/collections/weekend', image: '', colour: '#5d6437' },
      { heading: 'Cold mornings', link: '/collections/winterwear', image: '', colour: '#6a1f2c' },
    ],
    faqs: [
      { q: 'How do I find my size?', a: 'Open the size guide on any product page and compare it with something that already fits you. If you are between two sizes, take the larger one.' },
      { q: 'When will my order arrive?', a: 'Most orders arrive in {{standardDays}} days. The product page and checkout show the dates for your order.' },
      { q: 'Can I pay when it arrives?', a: '{{codLine}}' },
      { q: 'What if it doesn’t fit?', a: 'Ask for an exchange or return within {{returnDays}} days of delivery. Keep the tags on and don’t wash the piece.' },
    ],
  },

  offers: {
    multiBuy: { enabled: true, minItems: 2, percent: 10 },
    newsletterCoupon: 'HELLO10',
    coupons: [{ code: 'HELLO10', percent: 10, flat: 0, minSpend: 0, oncePerCustomer: true, active: true }],
  },

  shipping: {
    standard: { label: 'Standard delivery', fee: 0, freeOver: 0, minDays: 4, maxDays: 7 },
    express: { enabled: true, label: 'Express delivery', fee: 149, minDays: 2, maxDays: 3 },
    remoteExtraDays: 3,
    cod: { enabled: true, fee: 0, maxOrder: 5000 },
  },

  returns: { days: 7, refundDays: 7 },

  contact: { legalName: '', email: '', phone: '', whatsapp: '', address: '', hours: '', grievanceOfficer: '', gstin: '' },

  social: { instagram: '', facebook: '', youtube: '', pinterest: '' },

  // Each table belongs to a category. The first column also shows on the size buttons.
  sizeGuide: {
    note: 'Measurements are in inches. Measure over light clothing and keep the tape relaxed.',
    tables: [
      {
        title: 'Topwear',
        collection: 'topwear',
        columns: ['Chest', 'Shoulder', 'Length'],
        rows: [
          { size: 'S', values: [36, 17, 27] },
          { size: 'M', values: [38, 17.5, 28] },
          { size: 'L', values: [40, 18, 29] },
          { size: 'XL', values: [42, 18.5, 30] },
          { size: 'XXL', values: [44, 19.5, 31] },
          { size: '3XL', values: [46, 20, 31.5] },
          { size: '4XL', values: [48, 20.5, 32] },
          { size: '5XL', values: [50, 21, 32.5] },
        ],
      },
      {
        title: 'Bottomwear',
        collection: 'bottomwear',
        columns: ['Waist', 'Hip', 'Length'],
        rows: [
          { size: '28', values: [28, 35, 39] },
          { size: '30 / S', values: [30, 37, 40] },
          { size: '32 / M', values: [32, 39, 40] },
          { size: '34 / L', values: [34, 41, 41] },
          { size: '36 / XL', values: [36, 43, 41] },
          { size: '38 / XXL', values: [38, 45, 42] },
          { size: '40 / 3XL', values: [40, 47, 42] },
        ],
      },
    ],
  },

  reviews: { needApproval: true },

  pagesChecked: false,

  pages: defaultPages(),
});
