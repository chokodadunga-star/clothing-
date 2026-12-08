// ★ CART.JS — add/update/remove cart items, shared helpers
// The cart lives on the server (public/data/cart.json) so it
// persists across pages and reloads.

// =====================================================
// ADD A PRODUCT TO CART
//   addToCart('PROD-001', 1)                — plain
//   addToCart('PROD-001', 1, 'With jeans')  — with combo
// =====================================================
async function addToCart(productId, quantity = 1, comboName = null) {
  try {
    const body = { productId, quantity, color: comboName || null };
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed');
    if (typeof updateCartBadge === 'function') updateCartBadge();
    showToast('✓ Added to bag');
    return true;
  } catch (e) {
    console.error(e);
    showToast('Could not add to bag — please try again');
    return false;
  }
}

// =====================================================
// FETCH FULL CART (joined with product details)
// Returns [{ productId, name, price, image, combo, quantity, lineTotal }]
// =====================================================
async function getCartItems() {
  try {
    const [cartRes, prodRes] = await Promise.all([
      fetch('/api/cart'),
      fetch('/api/products')
    ]);
    const cartData = await cartRes.json();
    const prodData = await prodRes.json();

    const products = prodData.products || [];
    // Handle both array format [{...}] and object format {0: {...}, 1: {...}}
    let cartItems = cartData.items;
    if (!Array.isArray(cartItems)) {
      // Convert object with numeric keys to array of values
      cartItems = Object.values(cartItems).filter(item => item && item.productId);
    }
    const items = cartItems.map((ci) => {
      const p = products.find((x) => x.id === ci.productId);
      if (!p) return null;
      // Product page saves combos as "Combo name" or "Combo name / SIZE" —
      // match both so combo items get the combo price, not the base price.
      const combo = ci.color && Array.isArray(p.combo)
        ? p.combo.find((c) => ci.color === c.name || ci.color.startsWith(c.name + ' / ')) || null
        : null;
      const unitPrice = combo ? combo.price : p.price;
      return {
        productId: p.id,
        name: p.name,
        category: p.category,
        image: p.image,
        combo: combo ? ci.color : null,
        unitPrice,
        quantity: ci.quantity,
        lineTotal: unitPrice * ci.quantity
      };
    }).filter(Boolean);

    return items;
  } catch (e) {
    console.error('Cart load failed:', e);
    return [];
  }
}

function cartTotal(items) {
  return items.reduce((s, i) => s + i.lineTotal, 0);
}

// =====================================================
// UPDATE QUANTITY (server-side)
// =====================================================
async function updateCartQty(productId, comboName, quantity) {
  try {
    await fetch('/api/cart', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, color: comboName, quantity })
    });
    if (typeof updateCartBadge === 'function') updateCartBadge();
  } catch (e) {
    console.error(e);
  }
}

// =====================================================
// REMOVE ITEM
// =====================================================
async function removeCartItem(productId, comboName) {
  try {
    await fetch('/api/cart', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, color: comboName })
    });
    if (typeof updateCartBadge === 'function') updateCartBadge();
  } catch (e) {
    console.error(e);
  }
}

// =====================================================
// CLEAR CART (after order placed)
// =====================================================
async function clearCart() {
  try {
    await fetch('/api/cart', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    if (typeof updateCartBadge === 'function') updateCartBadge();
  } catch (e) {
    console.error(e);
  }
}

// =====================================================
// TOAST — small bottom-right notification
// =====================================================
function showToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  // force reflow so the transition replays
  void toast.offsetWidth;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2600);
}
