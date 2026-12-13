import { $, $$, pageData } from './core.js';
import { initCart, initCartPage } from './cart.js';
import { initAccount, initForms } from './forms.js';
import { initCards, initDialogs, initFrame, initHero, initMenus, initRail, initRecent, initSearch, initWishlistPage, wish } from './ui.js';

initDialogs();
initFrame();
initMenus();
initCart();
initCards();
initSearch();
initForms();
$$('[data-rail]').forEach(initRail);
wish.paint();

const pages = {
  home: initHero,
  wishlist: initWishlistPage,
  cart: initCartPage,
  account: initAccount,
  listing: async () => (await import('./listing.js')).initListing(),
  checkout: async () => (await import('./checkout.js')).initCheckout(),
  order: async () => (await import('./checkout.js')).initOrder(),
  product: async () => {
    (await import('./product.js')).initProduct($('[data-product]'));
    initRecent(pageData('product-data').id);
  },
};
pages[document.body.dataset.page]?.();

// Page-to-page fades are only decoration. If a browser skips one, carry on quietly.
for (const name of ['pageswap', 'pagereveal']) {
  addEventListener(name, ({ viewTransition: v }) => {
    for (const step of [v?.ready, v?.finished, v?.updateCallbackDone]) step?.catch(() => {});
  });
}
