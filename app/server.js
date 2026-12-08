// ★ BACKEND SERVER — Nude Clothing Brand
// ========================================
// Backend for multi-page e-commerce site
// - Products CRUD (from JSON files)
// - Cart and Checkout (Razorpay)
// - Admin Dashboard (login/password protected)
// - All routes with JSON data storage

const express = require('express');
const Razorpay = require('razorpay');
const cors = require('cors');
const session = require('express-session');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ★ RAZORPAY KEYS — REPLACE WITH YOUR LIVE/TEST KEYS
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_test_YOUR_TEST_KEY_HERE';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';

const razorpay = new Razorpay({
  key_id: RAZORPAY_KEY_ID,
  key_secret: RAZORPAY_KEY_SECRET
});

// ★ ADMIN CREDENTIALS — CHANGE THESE FOR PRODUCTION
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

// ★ DATA FILES - support Render disk mount at /data or local public/data
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../public/data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const CART_FILE = path.join(DATA_DIR, 'cart.json');

// ★ CORS — Allow frontend
app.use(cors());

// Parse JSON
app.use(express.json());

// Session middleware for admin auth
app.use(session({
  secret: process.env.SESSION_SECRET || 'nude-brand-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Serve static files from public/
app.use(express.static(path.join(__dirname, '../public')));

// ============================================
// 1) PRODUCTS ROUTES (CRUD)
// ============================================

// GET all products
app.get('/api/products', (req, res) => {
  try {
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    const products = JSON.parse(data);
    res.json({ success: true, products });
  } catch (error) {
    console.error('Error reading products:', error);
    res.status(500).json({ success: false, error: 'Failed to load products' });
  }
});

// GET single product by ID
app.get('/api/products/:id', (req, res) => {
  try {
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    const products = JSON.parse(data);
    const product = products.find(p => p.id === req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    res.json({ success: true, product });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ success: false, error: 'Failed to load product' });
  }
});

// NOTE: Product writes (create/update/delete) are admin-only and live at
// /api/admin/products (see section 4). Public API is read-only so visitors
// can browse but only the logged-in admin can change the catalog.

// ============================================
// 2) CART ROUTES
// ============================================

// GET cart
app.get('/api/cart', (req, res) => {
  try {
    if (!fs.existsSync(CART_FILE)) {
      return res.json({ success: true, items: [] });
    }
    const data = fs.readFileSync(CART_FILE, 'utf8');
    let cart = JSON.parse(data);
    // Ensure cart is always an array (handle old format with numeric keys)
    if (!Array.isArray(cart)) {
      cart = Object.values(cart).filter(item => item && item.productId);
    }
    res.json({ success: true, items: cart });
  } catch (error) {
    console.error('Error loading cart:', error);
    res.status(500).json({ success: false, error: 'Failed to load cart' });
  }
});

// Cart items are keyed on (productId, color) — treat undefined and null
// combo/size as the same so items added without a combo can still be
// updated/removed later.
function sameCartItem(item, productId, color) {
  return item.productId === productId && (item.color || null) === (color || null);
}

// POST to cart (add item)
app.post('/api/cart', (req, res) => {
  try {
    let cart = [];
    if (fs.existsSync(CART_FILE)) {
      const data = fs.readFileSync(CART_FILE, 'utf8');
      cart = JSON.parse(data);
    }

    const { productId, quantity = 1, color } = req.body;

    const existingIndex = cart.findIndex(item => sameCartItem(item, productId, color));
    if (existingIndex !== -1) {
      cart[existingIndex].quantity += quantity;
    } else {
      cart.push({ productId, quantity, color });
    }

    fs.writeFileSync(CART_FILE, JSON.stringify(cart, null, 2));
    res.json({ success: true, items: cart });
  } catch (error) {
    console.error('Error adding to cart:', error);
    res.status(500).json({ success: false, error: 'Failed to update cart' });
  }
});

// PUT cart (update quantity)
app.put('/api/cart', (req, res) => {
  try {
    const data = fs.readFileSync(CART_FILE, 'utf8');
    let cart = JSON.parse(data);

    const { productId, color, quantity } = req.body;
    const index = cart.findIndex(item => sameCartItem(item, productId, color));
    if (index !== -1) {
      if (quantity <= 0) {
        cart.splice(index, 1);
      } else {
        cart[index].quantity = quantity;
      }
    }

    fs.writeFileSync(CART_FILE, JSON.stringify(cart, null, 2));
    res.json({ success: true, items: cart });
  } catch (error) {
    console.error('Error updating cart quantity:', error);
    res.status(500).json({ success: false, error: 'Failed to update cart' });
  }
});

// DELETE cart — remove one item, or clear all if no productId given
app.delete('/api/cart', (req, res) => {
  try {
    const { productId, color } = req.body || {};

    // No productId → clear the whole cart (used after order placement)
    if (!productId) {
      fs.writeFileSync(CART_FILE, JSON.stringify([], null, 2));
      return res.json({ success: true, items: [] });
    }

    const data = fs.readFileSync(CART_FILE, 'utf8');
    let cart = JSON.parse(data);

    const index = cart.findIndex(item => sameCartItem(item, productId, color));
    if (index !== -1) {
      cart.splice(index, 1);
      fs.writeFileSync(CART_FILE, JSON.stringify(cart, null, 2));
    }

    res.json({ success: true, items: cart });
  } catch (error) {
    console.error('Error removing item from cart:', error);
    res.status(500).json({ success: false, error: 'Failed to update cart' });
  }
});

// ============================================
// 3) CHECKOUT & ORDERS
// ============================================

// GET all orders
app.get('/api/orders', (req, res) => {
  try {
    if (!fs.existsSync(ORDERS_FILE)) {
      return res.json({ success: true, orders: [] });
    }
    const data = fs.readFileSync(ORDERS_FILE, 'utf8');
    const orders = JSON.parse(data);
    res.json({ success: true, orders });
  } catch (error) {
    console.error('Error loading orders:', error);
    res.status(500).json({ success: false, error: 'Failed to load orders' });
  }
});

// POST create Razorpay order
app.post('/api/create-order', (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid amount' });
    }

    // No real keys configured → demo mode: fake an order so the
    // flow can be tested before the user adds live Razorpay keys.
    const usingPlaceholderKey = !process.env.RAZORPAY_KEY_ID || RAZORPAY_KEY_ID.startsWith('rzp_test_YOUR');

    if (usingPlaceholderKey) {
      const fakeOrder = {
        id: 'order_demo_' + Date.now(),
        amount: Math.round(amount * 100),
        currency: 'INR',
        receipt: 'order_' + Date.now(),
        status: 'created',
        demo: true
      };
      return res.json({
        success: true,
        demo: true,
        key_id: RAZORPAY_KEY_ID,
        amount: fakeOrder.amount,
        order_id: fakeOrder.id,
        order: fakeOrder
      });
    }

    const options = {
      amount: Math.round(amount * 100), // in paise
      currency: 'INR',
      receipt: 'order_' + Date.now()
    };

    razorpay.orders.create(options, (err, order) => {
      if (err) {
        console.error('Razorpay error:', err);
        return res.status(500).json({ success: false, error: 'Failed to create order' });
      }
      res.json({
        success: true,
        demo: false,
        key_id: RAZORPAY_KEY_ID,
        amount: order.amount,
        order_id: order.id,
        order
      });
    });
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    res.status(500).json({ success: false, error: 'Failed to create order' });
  }
});

// POST verify Razorpay payment signature, then save the order
app.post('/api/verify-payment', (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderData } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Missing payment fields' });
    }

    // Demo mode (placeholder keys): accept the payment without signature check
    const usingPlaceholderKey = !process.env.RAZORPAY_KEY_ID || RAZORPAY_KEY_ID.startsWith('rzp_test_YOUR');
    let verified = usingPlaceholderKey || razorpay_order_id.startsWith('order_demo_');

    // Real keys → verify the HMAC signature Razorpay sent back
    if (!verified && process.env.RAZORPAY_KEY_SECRET) {
      const crypto = require('crypto');
      const expectedSignature = crypto
        .createHmac('sha256', RAZORPAY_KEY_SECRET)
        .update(razorpay_order_id + '|' + razorpay_payment_id)
        .digest('hex');
      verified = expectedSignature === razorpay_signature;
    }

    if (!verified) {
      return res.status(400).json({ success: false, error: 'Payment verification failed' });
    }

    // Save the order
    let orders = [];
    if (fs.existsSync(ORDERS_FILE)) {
      const data = fs.readFileSync(ORDERS_FILE, 'utf8');
      orders = JSON.parse(data);
    }

    const newOrder = {
      id: 'ORD-' + Date.now(),
      customer: orderData || {},
      items: (orderData && orderData.items) || [],
      total: orderData ? calculateOrderTotal(orderData) : 0,
      paymentId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id,
      status: 'paid',
      createdAt: new Date().toISOString()
    };

    orders.unshift(newOrder);
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
    res.json({ success: true, order: newOrder });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ success: false, error: 'Failed to verify payment' });
  }
});

// Recompute the order total server-side (subtotal + shipping + tax - promo + cod)
const PROMO_CODES = {
  'WELCOME10': { type: 'percent', value: 10, min: 1000 },
  'FIRSTORDER': { type: 'flat', value: 200, min: 500 },
  'NUDENOW': { type: 'percent', value: 15, min: 3000 }
};

function calculateOrderTotal(orderData) {
  const items = orderData.items || [];
  const subtotal = items.reduce((s, i) => s + (Number(i.lineTotal) || 0), 0);
  const shipping = subtotal >= 2000 ? 0 : 100;
  const tax = Math.round(subtotal * 0.18);
  const codFee = orderData.paymentMethod === 'cod' ? 50 : 0;
  let discount = 0;
  const promo = orderData.promoCode && PROMO_CODES[orderData.promoCode];
  if (promo && subtotal >= promo.min) {
    discount = promo.type === 'percent'
      ? Math.round(subtotal * promo.value / 100)
      : promo.value;
  }
  return subtotal + shipping + tax - discount + codFee;
}

// POST save order (COD / manual orders)
app.post('/api/orders', (req, res) => {
  try {
    let orders = [];
    if (fs.existsSync(ORDERS_FILE)) {
      const data = fs.readFileSync(ORDERS_FILE, 'utf8');
      orders = JSON.parse(data);
    }

    const newOrder = {
      id: 'ORD-' + Date.now(),
      customer: req.body.customer || req.body, // accept flat checkout payloads
      items: req.body.items || [],
      total: req.body.total !== undefined ? parseFloat(req.body.total) : calculateOrderTotal(req.body),
      paymentId: req.body.paymentId || null,
      status: req.body.paymentMethod === 'cod' ? 'cod' : 'paid',
      createdAt: new Date().toISOString()
    };

    orders.unshift(newOrder); // Add to top
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
    res.json({ success: true, order: newOrder });
  } catch (error) {
    console.error('Error saving order:', error);
    res.status(500).json({ success: false, error: 'Failed to save order' });
  }
});

// ============================================
// 4) ADMIN DASHBOARD
// ============================================

app.post('/api/admin/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      req.session.admin = true;
      return res.json({ success: true, message: 'Login successful' });
    }
    res.status(401).json({ success: false, error: 'Invalid credentials' });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

app.post('/api/admin/logout', (req, res) => {
  try {
    req.session.admin = false;
    res.json({ success: true, message: 'Logged out' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Logout failed' });
  }
});

// GET admin auth status (for checking session on page load)
app.get('/api/admin/me', (req, res) => {
  if (req.session && req.session.admin) {
    return res.json({ success: true, authenticated: true, user: { username: ADMIN_USERNAME } });
  }
  res.json({ success: true, authenticated: false });
});

// Middleware to check admin auth
const adminAuth = (req, res, next) => {
  if (req.session && req.session.admin) {
    return next();
  }
  res.status(401).json({ success: false, error: 'Unauthorized' });
};

// GET products for admin
app.get('/api/admin/products', adminAuth, (req, res) => {
  try {
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    const products = JSON.parse(data);
    res.json({ success: true, products });
  } catch (error) {
    console.error('Error loading products:', error);
    res.status(500).json({ success: false, error: 'Failed to load products' });
  }
});

// POST product to admin
app.post('/api/admin/products', adminAuth, (req, res) => {
  try {
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    const products = JSON.parse(data);

    const newProduct = {
      id: 'PROD-' + Date.now(),
      name: req.body.name,
      category: req.body.category || 'unisex',
      price: parseFloat(req.body.price),
      originalPrice: parseFloat(req.body.originalPrice) || null,
      image: req.body.image,
      images: req.body.images || [],
      description: req.body.description || '',
      notes: req.body.notes || '',
      stock: parseInt(req.body.stock) || 0,
      combo: req.body.combo || null,
      featured: req.body.featured || false,
      createdAt: new Date().toISOString()
    };

    products.push(newProduct);
    fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));
    res.json({ success: true, product: newProduct });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ success: false, error: 'Failed to create product' });
  }
});

// PUT product in admin
app.put('/api/admin/products/:id', adminAuth, (req, res) => {
  try {
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    const products = JSON.parse(data);

    const index = products.findIndex(p => p.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    const updatedProduct = {
      ...products[index],
      name: req.body.name || products[index].name,
      category: req.body.category || products[index].category,
      price: req.body.price !== undefined ? parseFloat(req.body.price) : products[index].price,
      originalPrice: req.body.originalPrice !== undefined ? parseFloat(req.body.originalPrice) : products[index].originalPrice,
      image: req.body.image || products[index].image,
      images: req.body.images || products[index].images,
      description: req.body.description || products[index].description,
      notes: req.body.notes || products[index].notes,
      stock: req.body.stock !== undefined ? parseInt(req.body.stock) : products[index].stock,
      combo: req.body.combo !== undefined ? req.body.combo : products[index].combo,
      featured: req.body.featured !== undefined ? req.body.featured : products[index].featured,
      updatedAt: new Date().toISOString()
    };

    products[index] = updatedProduct;
    fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));
    res.json({ success: true, product: updatedProduct });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ success: false, error: 'Failed to update product' });
  }
});

// DELETE product in admin
app.delete('/api/admin/products/:id', adminAuth, (req, res) => {
  try {
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    const products = JSON.parse(data);

    const index = products.findIndex(p => p.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    products.splice(index, 1);
    fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ success: false, error: 'Failed to delete product' });
  }
});

// GET orders for admin
app.get('/api/admin/orders', adminAuth, (req, res) => {
  try {
    if (!fs.existsSync(ORDERS_FILE)) {
      return res.json({ success: true, orders: [] });
    }
    const data = fs.readFileSync(ORDERS_FILE, 'utf8');
    const orders = JSON.parse(data);
    res.json({ success: true, orders });
  } catch (error) {
    console.error('Error loading orders:', error);
    res.status(500).json({ success: false, error: 'Failed to load orders' });
  }
});

// ============================================
// 5) FRONTEND PAGES ROUTES
// ============================================

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin.html'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/home.html'));
});

app.get('/home', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/home.html'));
});

app.get('/men', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/men.html'));
});

app.get('/women', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/women.html'));
});

app.get('/unisex', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/unisex.html'));
});

app.get('/product', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/product.html'));
});

app.get('/cart', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/cart.html'));
});

app.get('/checkout', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/checkout.html'));
});

app.get('/about', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/about.html'));
});

app.get('/contact', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/contact.html'));
});

app.get('/faq', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/faq.html'));
});

app.get('/order-confirmation', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/order-confirmation.html'));
});

// ============================================
// 6) SPA Fallback
// ============================================

app.get('*', (req, res) => {
  // If the route matches a static file, express static will handle it
  // This catches any unmatched routes and redirects to home
  res.redirect('/');
});

// Start server
app.listen(PORT, () => {
  console.log('🛒 Nude Clothing Brand Backend running on port', PORT);
  console.log('🔥 Admin login:', ADMIN_USERNAME, 'password:', ADMIN_PASSWORD);
  console.log('💳 Razorpay key:', RAZORPAY_KEY_ID);
});
