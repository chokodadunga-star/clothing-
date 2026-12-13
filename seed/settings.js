import { defaultPages } from './pages.js';

/** Starting settings. After the first run these live in data/settings.json and are edited in the admin page. */
export const defaultSettings = () => ({
  brand: {
    name: 'TrendBrand',
    tagline: 'Ready-to-wear for every day and every function',
    logo: '',
    description: 'Shop suit sets, kurta sets, gowns, sarees, lehengas and co-ords online, delivered across India.',
  },

  announcements: ['Free delivery across India', 'Buy any 2, save 10% in your cart', 'Cash on delivery available'],

  menu: [
    { label: 'New in', link: '/collections/new-in' },
    { label: 'Best sellers', link: '/collections/best-sellers' },
    { label: 'Suit sets', link: '/collections/suit-sets' },
    { label: 'Kurta sets', link: '/collections/kurta-sets' },
    { label: 'Gowns', link: '/collections/gowns' },
    { label: 'Sarees', link: '/collections/sarees' },
    { label: 'Lehengas', link: '/collections/lehengas' },
    { label: 'Indo-western', link: '/collections/indo-western' },
    { label: 'Co-ords', link: '/collections/co-ords' },
    { label: 'Under ₹999', link: '/collections/under-999' },
  ],

  // rule: "category" lists products you put in it. The others fill themselves.
  collections: [
    { handle: 'suit-sets', title: 'Suit sets', description: 'Kurta, bottom and dupatta, matched and ready to wear.', image: '', rule: 'category', value: '' },
    { handle: 'kurta-sets', title: 'Kurta sets', description: 'Easy two-piece sets for work, college and weekends.', image: '', rule: 'category', value: '' },
    { handle: 'gowns', title: 'Gowns', description: 'Full-length flare for evenings and receptions.', image: '', rule: 'category', value: '' },
    { handle: 'sarees', title: 'Sarees', description: 'Six yards for festivals, functions and everyday drapes.', image: '', rule: 'category', value: '' },
    { handle: 'lehengas', title: 'Lehengas', description: 'Twirl-ready sets for weddings and sangeet nights.', image: '', rule: 'category', value: '' },
    { handle: 'indo-western', title: 'Indo-western', description: 'Skirts, jackets and drapes that mix both wardrobes.', image: '', rule: 'category', value: '' },
    { handle: 'co-ords', title: 'Co-ords', description: 'Matching tops and bottoms. One decision, full outfit.', image: '', rule: 'category', value: '' },
    { handle: 'best-sellers', title: 'Best sellers', description: 'The styles you have picked as your strongest.', image: '', rule: 'tag', value: 'best' },
    { handle: 'trending', title: 'Trending', description: 'What everyone is looking at right now.', image: '', rule: 'tag', value: 'trending' },
    { handle: 'new-in', title: 'New in', description: 'The latest styles in the shop.', image: '', rule: 'tag', value: 'new' },
    { handle: 'wedding', title: 'Wedding guest', description: 'Outfits for the big day and every event around it.', image: '', rule: 'tag', value: 'wedding' },
    { handle: 'festive', title: 'Festive', description: 'Colour and sparkle for the festival calendar.', image: '', rule: 'tag', value: 'festive' },
    { handle: 'everyday', title: 'Everyday', description: 'Comfortable sets you can wear on repeat.', image: '', rule: 'tag', value: 'everyday' },
    { handle: 'under-999', title: 'Under ₹999', description: 'Good-looking sets that cost less than a thousand.', image: '', rule: 'maxPrice', value: '999' },
    { handle: 'all', title: 'All clothing', description: 'Everything in the shop.', image: '', rule: 'all', value: '' },
  ],

  home: {
    slides: [
      { heading: 'New colours just landed', text: 'Fresh suit sets, kurtas and co-ords in this week’s drop.', button: 'See what’s new', link: '/collections/new-in', image: '', colour: '#2f22c9' },
      { heading: 'Dressed for the function', text: 'Lehengas, gowns and sarees for weddings, sangeets and festivals.', button: 'Shop wedding guest', link: '/collections/wedding', image: '', colour: '#6b1730' },
      { heading: 'Pick two, save 10%', text: 'Mix any sizes, colours and styles. Your cart takes the discount off for you.', button: 'Start choosing', link: '/collections/all', image: '', colour: '#0d6b4f' },
    ],
    categories: ['suit-sets', 'kurta-sets', 'gowns', 'sarees', 'lehengas', 'indo-western', 'co-ords'],
    rows: [
      { title: 'Best sellers', collection: 'best-sellers', style: 'grid', count: 10 },
      { title: 'Trending now', collection: 'trending', style: 'slider', count: 10 },
      { title: 'Festive picks', collection: 'festive', style: 'slider', count: 10 },
      { title: 'New in', collection: 'new-in', style: 'grid', count: 10 },
    ],
    banners: [
      { heading: 'Gowns with full flare', text: 'Made for entrances.', link: '/collections/gowns', image: '', colour: '#0f6f7c' },
      { heading: 'Sarees for every mood', text: 'Plain, printed and worked.', link: '/collections/sarees', image: '', colour: '#b4512a' },
    ],
    occasions: [
      { heading: 'Wedding guest', link: '/collections/wedding', image: '', colour: '#c8456b' },
      { heading: 'Festive', link: '/collections/festive', image: '', colour: '#e79a12' },
      { heading: 'Everyday', link: '/collections/everyday', image: '', colour: '#7fb2dc' },
    ],
    faqs: [
      { q: 'How do I find my size?', a: 'Open the size guide on any product page and compare it with a garment that already fits you. If you are between two sizes, take the larger one.' },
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

  sizeGuide: {
    note: 'Body measurements in inches. Measure over light clothing and keep the tape relaxed.',
    columns: ['Bust', 'Waist', 'Hip'],
    rows: [
      { size: 'XS', values: [34, 28, 36] },
      { size: 'S', values: [36, 30, 38] },
      { size: 'M', values: [38, 32, 40] },
      { size: 'L', values: [40, 34, 42] },
      { size: 'XL', values: [42, 36, 44] },
      { size: 'XXL', values: [44, 38, 46] },
    ],
  },

  reviews: { needApproval: true },

  pagesChecked: false,

  pages: defaultPages(),
});
