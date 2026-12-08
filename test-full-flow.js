const http = require('http');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data, headers: res.headers }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function test() {
  try {
    // Test 1: Get products
    console.log('=== Test 1: Get Products ===');
    const products = await request({ hostname: 'localhost', port: 3000, path: '/api/products', method: 'GET' });
    console.log('Status:', products.status);
    const prodData = JSON.parse(products.body);
    console.log('Products count:', prodData.products?.length || 0);
    console.log('First product:', prodData.products?.[0]?.name);

    // Test 2: Add to cart
    console.log('\n=== Test 2: Add to Cart ===');
    const addBody = JSON.stringify({ productId: 'PROD-001', quantity: 1, color: 'With jeans' });
    const addResult = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(addBody) } }, addBody);
    console.log('Status:', addResult.status);
    console.log('Body:', addResult.body);

    // Test 3: Get cart
    console.log('\n=== Test 3: Get Cart ===');
    const cart = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'GET' });
    console.log('Status:', cart.status);
    console.log('Body:', cart.body);

    // Test 4: Get cart items with product details (via cart.js logic)
    console.log('\n=== Test 4: Get Cart Items (joined) ===');
    const cartData = JSON.parse(cart.body);
    const items = (cartData.items || []).map((ci) => {
      const p = prodData.products.find((x) => x.id === ci.productId);
      if (!p) return null;
      const combo = ci.color && Array.isArray(p.combo)
        ? p.combo.find((c) => c.name === ci.color) || null
        : null;
      const unitPrice = combo ? combo.price : p.price;
      return {
        productId: p.id,
        name: p.name,
        category: p.category,
        image: p.image,
        combo: combo ? combo.name : null,
        unitPrice,
        quantity: ci.quantity,
        lineTotal: unitPrice * ci.quantity
      };
    }).filter(Boolean);
    console.log('Cart items:', JSON.stringify(items, null, 2));

    // Test 5: Create Razorpay order
    console.log('\n=== Test 5: Create Razorpay Order ===');
    const total = items.reduce((s, i) => s + i.lineTotal, 0);
    const shipping = total >= 2000 ? 0 : 100;
    const tax = Math.round(total * 0.18);
    const grandTotal = total + shipping + tax;
    console.log('Subtotal:', total, 'Shipping:', shipping, 'Tax:', tax, 'Grand Total:', grandTotal);

    const orderBody = JSON.stringify({ amount: grandTotal });
    const orderResult = await request({ hostname: 'localhost', port: 3000, path: '/api/create-order', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(orderBody) } }, orderBody);
    console.log('Status:', orderResult.status);
    console.log('Body:', orderResult.body);

    // Test 6: Verify payment (demo mode)
    console.log('\n=== Test 6: Verify Payment (Demo) ===');
    const verifyBody = JSON.stringify({
      razorpay_order_id: 'order_demo_123',
      razorpay_payment_id: 'pay_demo_456',
      razorpay_signature: 'demo',
      orderData: {
        customer: { email: 'test@test.com', phone: '9999999999', firstName: 'Test', lastName: 'User', address1: '123 Test St', city: 'Mumbai', state: 'MH', pincode: '400001', country: 'IN' },
        items: items.map(i => ({ productId: i.productId, name: i.name, combo: i.combo, unitPrice: i.unitPrice, quantity: i.quantity, lineTotal: i.lineTotal })),
        paymentMethod: 'razorpay'
      }
    });
    const verifyResult = await request({ hostname: 'localhost', port: 3000, path: '/api/verify-payment', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(verifyBody) } }, verifyBody);
    console.log('Status:', verifyResult.status);
    console.log('Body:', verifyResult.body);

    // Test 7: COD order
    console.log('\n=== Test 7: COD Order ===');
    const codBody = JSON.stringify({
      customer: { email: 'cod@test.com', phone: '8888888888', firstName: 'COD', lastName: 'User', address1: '456 COD Ave', city: 'Delhi', state: 'DL', pincode: '110001', country: 'IN' },
      items: items.map(i => ({ productId: i.productId, name: i.name, combo: i.combo, unitPrice: i.unitPrice, quantity: i.quantity, lineTotal: i.lineTotal })),
      paymentMethod: 'cod'
    });
    const codResult = await request({ hostname: 'localhost', port: 3000, path: '/api/orders', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(codBody) } }, codBody);
    console.log('Status:', codResult.status);
    console.log('Body:', codResult.body);

    // Test 8: Admin login
    console.log('\n=== Test 8: Admin Login ===');
    const loginBody = JSON.stringify({ username: 'admin', password: 'admin123' });
    const loginResult = await request({ hostname: 'localhost', port: 3000, path: '/api/admin/login', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginBody) } }, loginBody);
    console.log('Status:', loginResult.status);
    console.log('Body:', loginResult.body);
    console.log('Headers:', loginResult.headers);

    // Test 9: Admin get products
    console.log('\n=== Test 9: Admin Get Products ===');
    const cookie = loginResult.headers['set-cookie']?.join('; ') || '';
    const adminProdResult = await request({ hostname: 'localhost', port: 3000, path: '/api/admin/products', method: 'GET', headers: { 'Cookie': cookie } });
    console.log('Status:', adminProdResult.status);
    console.log('Body:', adminProdResult.body);

    // Test 10: Admin create product
    console.log('\n=== Test 10: Admin Create Product ===');
    const newProdBody = JSON.stringify({
      name: 'Test Product',
      category: 'women',
      price: 999,
      originalPrice: 1499,
      image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&h=800&fit=crop',
      description: 'Test product description',
      notes: 'Test notes',
      stock: 10,
      combo: [{ name: 'Test Combo', price: 1500, originalPrice: 2000, description: 'Test combo desc', stock: 5 }],
      color: 'test',
      featured: false
    });
    const createProdResult = await request({ hostname: 'localhost', port: 3000, path: '/api/admin/products', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(newProdBody), 'Cookie': cookie } }, newProdBody);
    console.log('Status:', createProdResult.status);
    console.log('Body:', createProdResult.body);

  } catch (e) {
    console.error('Error:', e);
  }
}

test();