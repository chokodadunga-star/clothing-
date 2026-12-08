const http = require('http');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function test() {
  try {
    // Test GET cart (empty)
    console.log('=== Test GET /api/cart (empty) ===');
    let cart = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'GET' });
    console.log('Status:', cart.status);
    console.log('Body:', cart.body);

    // Test POST add to cart
    console.log('\n=== Test POST /api/cart (add item) ===');
    const addBody = JSON.stringify({ productId: 'PROD-001', quantity: 1, color: 'With jeans' });
    let addResult = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(addBody) } }, addBody);
    console.log('Status:', addResult.status);
    console.log('Body:', addResult.body);

    // Test GET cart (with item)
    console.log('\n=== Test GET /api/cart (with item) ===');
    cart = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'GET' });
    console.log('Status:', cart.status);
    console.log('Body:', cart.body);

    // Test POST add another item
    console.log('\n=== Test POST /api/cart (add combo item) ===');
    const addBody2 = JSON.stringify({ productId: 'PROD-003', quantity: 2, color: 'With midi skirt / L' });
    addResult = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(addBody2) } }, addBody2);
    console.log('Status:', addResult.status);
    console.log('Body:', addResult.body);

    // Test GET cart (with multiple items)
    console.log('\n=== Test GET /api/cart (multiple items) ===');
    cart = await request({ hostname: 'localhost', port: 3000, path: '/api/cart', method: 'GET' });
    console.log('Status:', cart.status);
    console.log('Body:', cart.body);

  } catch (e) {
    console.error('Error:', e);
  }
}

test();