// test/app.test.js - Automated tests for South Indian Menu online ordering, meal slots, price settings, and staff access
const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable, Writable } = require('node:stream');
const { EventEmitter } = require('node:events');
const { createServer, getKitchenStatus } = require('../server');
const FoodCenterDB = require('../db');

test('Kitchen hours use India time at opening and closing boundaries', () => {
  for (const [time, expected] of [
    ['07:59:00', false], ['08:00:00', true], ['09:17:00', true],
    ['20:59:00', true], ['21:00:00', false], ['21:01:00', false]
  ]) {
    assert.equal(getKitchenStatus(new Date('2026-12-30T' + time + '+05:30')).isOpen, expected, time);
  }
});

test('Public event stream never includes order details', () => {
  const app = createServer(new FoodCenterDB(':memory:'));
  const req = new EventEmitter();
  req.url = '/api/events'; req.method = 'GET'; req.headers = { host: 'localhost' };
  const writes = [];
  const res = { writeHead() {}, write(chunk) { writes.push(chunk); } };
  try {
    app.server.emit('request', req, res);
    app.broadcast('order:new', { order: { customer_phone: 'private' } });
    app.broadcast('order:status', { order: { customer_name: 'private' } });
    assert.ok(!writes.join('').includes('private'));
    assert.ok(writes.join('').includes('"changed":true'));
  } finally {
    req.emit('close');
    app.close();
  }
});

// In-memory HTTP request dispatcher that triggers the server's request listener directly
function dispatchRequest(serverInstance, { path, method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = new Readable({
      read() {}
    });

    req.url = path;
    req.method = method;
    req.headers = {
      host: 'localhost:3000',
      ...headers
    };

    if (body !== null) {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = Buffer.byteLength(payload).toString();
      req.push(payload);
    }
    req.push(null); // End of stream

    let responseStatusCode = 200;
    let responseHeaders = {};
    const chunks = [];

    const res = new EventEmitter();
    res.writeHead = (statusCode, hdrs = {}) => {
      responseStatusCode = statusCode;
      responseHeaders = { ...responseHeaders, ...hdrs };
    };

    res.setHeader = (key, val) => {
      responseHeaders[key.toLowerCase()] = val;
    };

    res.write = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    };

    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let data = rawBody;
      try {
        data = JSON.parse(rawBody);
      } catch (e) {
        // Not JSON
      }
      resolve({
        statusCode: responseStatusCode,
        headers: responseHeaders,
        data
      });
    };

    req.on('error', reject);
    serverInstance.emit('request', req, res);
  });
}

test('South Indian Menu Ordering System - Test Suite', async (t) => {
  process.env.NODE_ENV = 'test';
  process.env.BYPASS_KITCHEN_HOURS = 'true';
  // Set bypass OTP verification for general test suite orders
  process.env.BYPASS_OTP = 'true';

  // Use in-memory DB for pristine test runs
  const db = new FoodCenterDB(':memory:');
  const app = createServer(db);

  t.after(() => {
    app.close();
  });

  let staffToken = null;

  await t.test('1. Public Info & 4 Meal-time Sections Retrieval', async () => {
    const infoRes = await dispatchRequest(app.server, { path: '/api/info' });
    assert.equal(infoRes.statusCode, 200);
    assert.equal(infoRes.data.data.name, 'Sri Eshwar College, Coimbatore • Amenity Center');
    assert.equal(infoRes.data.data.phone, '+91 9003884444');
    assert.equal(infoRes.data.data.address, 'Sri Eshwar College, Coimbatore');

    const catRes = await dispatchRequest(app.server, { path: '/api/categories' });
    assert.equal(catRes.statusCode, 200);
    assert.equal(catRes.data.data.length, 4);
    const categorySlugs = catRes.data.data.map(c => c.slug);
    assert.deepEqual(categorySlugs, ['breakfast', 'afternoon', 'snacks', 'dinner']);

    const menuRes = await dispatchRequest(app.server, { path: '/api/menu' });
    assert.equal(menuRes.statusCode, 200);
    assert.equal(menuRes.data.data[0].name, 'Plain Idli');
    assert.equal(menuRes.data.data[0].price, 40);
  });

  await t.test('2. Successful Checkout & INR Stock Deduction', async () => {
    // Get item 1 (Plain Idli) initial stock
    const item1Before = db.getMenuItemById(1);
    const initialStock = item1Before.stock;

    const orderPayload = {
      customer_name: 'Anand Kumar',
      customer_phone: '9003884444',
      notes: 'Extra coconut chutney please',
      payment_confirmed: true,
      items: [
        { id: 1, quantity: 2 } // 2x Plain Idli (₹40 * 2 = ₹80)
      ]
    };

    const res = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: orderPayload
    });

    assert.equal(res.statusCode, 201);
    assert.ok(res.data.success);
    assert.ok(res.data.data.order_number);
    assert.equal(typeof res.data.data.order_number, 'string');
    assert.equal(res.data.data.customer_name, 'Anand Kumar');
    assert.equal(res.data.data.status, 'NEW');
    assert.equal(res.data.data.total, 80);
    assert.equal(res.data.data.payment_status, 'Customer confirmed payment');
    assert.equal(res.data.data.items.length, 1);
    assert.equal(res.data.data.items[0].quantity, 2);

    // Verify stock was deducted by exactly 2
    const item1After = db.getMenuItemById(1);
    assert.equal(item1After.stock, initialStock - 2);

    // Verify order tracking endpoint works by order number
    const trackRes = await dispatchRequest(app.server, {
      path: `/api/orders/${res.data.data.order_number}`
    });
    assert.equal(trackRes.statusCode, 200);
    assert.equal(trackRes.data.data.customer_name, 'Anand Kumar');
  });

  await t.test('3. Insufficient Stock Prevention & Descriptive Error', async () => {
    const item2 = db.getMenuItemById(2); // Plain Dosa
    const excessiveQuantity = item2.stock + 50;

    const res = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Over Order Buyer',
        customer_phone: '9876543210',
        payment_confirmed: true,
        items: [{ id: 2, quantity: excessiveQuantity }]
      }
    });

    assert.equal(res.statusCode, 409); // Conflict
    assert.equal(res.data.code, 'INSUFFICIENT_STOCK');
    assert.ok(res.data.details.length > 0);
    assert.equal(res.data.details[0].itemId, 2);
    assert.equal(res.data.details[0].available, item2.stock);

    // Ensure stock remained unchanged
    const item2After = db.getMenuItemById(2);
    assert.equal(item2After.stock, item2.stock);
  });

  await t.test('4. Price Not Set Prevents Order', async () => {
    // Item 4 is Pongal (price is null)
    const pongal = db.getMenuItemById(4);
    assert.equal(pongal.price, null);

    const res = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Test Customer',
        customer_phone: '9003884444',
        payment_confirmed: true,
        items: [{ id: 4, quantity: 1 }]
      }
    });

    assert.equal(res.statusCode, 409);
    assert.ok(res.data.details[0].message.includes('price is not set'));
  });

  await t.test('5. Concurrency Test: Preventing Overselling on Simultaneous Orders', async () => {
    // Set item 3 (Filter Coffee) stock to exactly 1
    db.updateItemStock(3, { stock: 1 });
    assert.equal(db.getMenuItemById(3).stock, 1);

    // Fire 2 simultaneous checkout requests both trying to buy 1 item
    const [res1, res2] = await Promise.all([
      dispatchRequest(app.server, {
        path: '/api/orders',
        method: 'POST',
        body: { customer_name: 'Customer A', customer_phone: '9000000001', payment_confirmed: true, items: [{ id: 3, quantity: 1 }] }
      }),
      dispatchRequest(app.server, {
        path: '/api/orders',
        method: 'POST',
        body: { customer_name: 'Customer B', customer_phone: '9000000002', payment_confirmed: true, items: [{ id: 3, quantity: 1 }] }
      })
    ]);

    const successes = [res1, res2].filter(r => r.statusCode === 201);
    const conflicts = [res1, res2].filter(r => r.statusCode === 409);

    assert.equal(successes.length, 1, 'Exactly one order should succeed');
    assert.equal(conflicts.length, 1, 'The other concurrent order should be rejected with 409 Conflict');

    // Final stock must be 0, never negative!
    const item3After = db.getMenuItemById(3);
    assert.equal(item3After.stock, 0);
  });

  await t.test('6. Staff Authentication & Access Control (including demo sigma)', async () => {
    // Unauthenticated access should be rejected
    const unauthRes = await dispatchRequest(app.server, { path: '/api/staff/orders' });
    assert.equal(unauthRes.statusCode, 401);

    // Bad password
    const badLogin = await dispatchRequest(app.server, {
      path: '/api/auth/login',
      method: 'POST',
      body: { username: 'sigma', password: 'wrongpassword' }
    });
    assert.equal(badLogin.statusCode, 401);

    // Successful login with demo staff: sigma / 123123123
    const loginRes = await dispatchRequest(app.server, {
      path: '/api/auth/login',
      method: 'POST',
      body: { username: 'sigma', password: '123123123' }
    });
    assert.equal(loginRes.statusCode, 200);
    assert.ok(loginRes.data.token);
    assert.equal(loginRes.data.user.username, 'sigma');

    staffToken = loginRes.data.token;

    // Authenticated access with Bearer token
    const authRes = await dispatchRequest(app.server, {
      path: '/api/staff/orders',
      headers: { 'authorization': `Bearer ${staffToken}` }
    });
    assert.equal(authRes.statusCode, 200);
    assert.ok(Array.isArray(authRes.data.data));
  });

  await t.test('7. Order Status Progression (Accept, Completed, Paid) & Restocking on Cancellation', async () => {
    // Place an order for item 5 (South Indian Meals, ₹130, 2 portions)
    const item5Before = db.getMenuItemById(5).stock;
    const orderRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Priya Sundaram',
        customer_phone: '9443322110',
        payment_confirmed: true,
        items: [{ id: 5, quantity: 2 }]
      }
    });
    assert.equal(orderRes.statusCode, 201);
    const orderId = orderRes.data.data.id;
    assert.equal(orderRes.data.data.payment_status, 'Customer confirmed payment');
    assert.equal(db.getMenuItemById(5).stock, item5Before - 2);

    // Staff updates to ACCEPTED
    const acceptRes = await dispatchRequest(app.server, {
      path: `/api/staff/orders/${orderId}/status`,
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: { status: 'ACCEPTED' }
    });
    assert.equal(acceptRes.statusCode, 200);
    assert.equal(acceptRes.data.data.status, 'ACCEPTED');

    // Staff marks as PAID
    const paidRes = await dispatchRequest(app.server, {
      path: `/api/staff/orders/${orderId}/paid`,
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${staffToken}` }
    });
    assert.equal(paidRes.statusCode, 200);
    assert.equal(paidRes.data.data.payment_status, 'PAID');

    // Staff marks as COMPLETED
    const completeRes = await dispatchRequest(app.server, {
      path: `/api/staff/orders/${orderId}/status`,
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: { status: 'COMPLETED' }
    });
    assert.equal(completeRes.statusCode, 200);
    assert.equal(completeRes.data.data.status, 'COMPLETED');

    // Place second order to test cancellation
    const order2Res = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Karthik Raja',
        customer_phone: '9443322111',
        payment_confirmed: true,
        items: [{ id: 5, quantity: 1 }]
      }
    });
    assert.equal(order2Res.statusCode, 201);
    const order2Id = order2Res.data.data.id;

    // Cancel order & verify automatic restocking
    const cancelRes = await dispatchRequest(app.server, {
      path: `/api/staff/orders/${order2Id}/status`,
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: { status: 'CANCELLED', reason: 'Customer requested cancellation' }
    });
    assert.equal(cancelRes.statusCode, 200);
    assert.equal(cancelRes.data.data.status, 'CANCELLED');
    assert.equal(cancelRes.data.stockRestored, true);
  });

  await t.test('8. Staff Menu Price Settings & Add New Dish', async () => {
    // Set price for Pongal (Expenditure 25, Profit 15 => Total 40)
    const updateRes = await dispatchRequest(app.server, {
      path: '/api/staff/menu/4',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: { expenditure: 25, profit: 15 }
    });
    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.data.data.price, 40);
    assert.equal(updateRes.data.data.expenditure, 25);
    assert.equal(updateRes.data.data.profit, 15);

    // Add new dish
    const addRes = await dispatchRequest(app.server, {
      path: '/api/staff/menu',
      method: 'POST',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: {
        name: 'Ghee Roast Dosa',
        description: 'Crispy conical dosa roasted in fragrant desi ghee',
        expenditure: 40,
        profit: 30,
        stock: 20,
        category_id: 1,
        slots: ['breakfast', 'dinner']
      }
    });
    assert.equal(addRes.statusCode, 201);
    assert.equal(addRes.data.data.name, 'Ghee Roast Dosa');
    assert.equal(addRes.data.data.price, 70); // 40 + 30
    assert.equal(addRes.data.data.stock, 20);
  });

  await t.test('9. Daily & Monthly Profit Calculations and Expenses', async () => {
    // Record expense
    const expRes = await dispatchRequest(app.server, {
      path: '/api/staff/expenses',
      method: 'POST',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: {
        amount: 200,
        category: 'Vegetables',
        note: 'Fresh curry leaves and tomatoes'
      }
    });
    assert.equal(expRes.statusCode, 201);
    assert.equal(expRes.data.data.amount, 200);

    // Profit report endpoint
    const repRes = await dispatchRequest(app.server, {
      path: '/api/staff/reports/profit',
      headers: { 'authorization': `Bearer ${staffToken}` }
    });
    assert.equal(repRes.statusCode, 200);
    assert.ok(repRes.data.data.daily);
    assert.ok(repRes.data.data.monthly);
  });

  await t.test('10. Common Public QR Code API', async () => {
    const qrRes = await dispatchRequest(app.server, { path: '/api/qr' });
    assert.equal(qrRes.statusCode, 200);
    assert.ok(qrRes.data.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(qrRes.data.targetUrl.includes('#order'));
  });

  await t.test('11. Static Asset Serving', async () => {
    const htmlRes = await dispatchRequest(app.server, { path: '/' });
    assert.equal(htmlRes.statusCode, 200);
    assert.ok(htmlRes.data.includes('Amenity Menu'));
    assert.ok(htmlRes.data.includes('btnOrderHistory'));
    assert.ok(htmlRes.data.includes('orderHistoryModal'));
    assert.ok(htmlRes.data.includes('browseClockBox'));
    assert.ok(htmlRes.data.includes('browseClockTime'));

    const cssRes = await dispatchRequest(app.server, { path: '/css/style.css' });
    assert.equal(cssRes.statusCode, 200);
    assert.ok(cssRes.data.includes('--primary'));
    assert.ok(cssRes.data.includes('order-history-badge'));
    assert.ok(cssRes.data.includes('live-clock-card'));
    assert.ok(cssRes.data.includes('.cart-items-list .cart-item-img'));

    const jsRes = await dispatchRequest(app.server, { path: '/js/app.js' });
    assert.equal(jsRes.statusCode, 200);
    assert.ok(jsRes.data.includes('>Time:</span>'));
    assert.ok(!jsRes.data.includes('Exact Time (Asia/Kolkata):'));
    assert.ok(!jsRes.data.includes('<img class="cart-item-img"'));
    assert.ok(jsRes.data.includes('class="menu-img"'));
  });

  await t.test('12. Order History, 5-Digit Numbering & Full Customer Flow Lifecycle', async () => {
    // Customer places Order A
    const orderARes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Priya Raman',
        customer_phone: '9840123456',
        notes: 'Less spicy',
        payment_confirmed: true,
        items: [{ id: 1, quantity: 1 }] // 1x Plain Idli
      }
    });
    assert.equal(orderARes.statusCode, 201);
    const orderA = orderARes.data.data;
    assert.ok(orderA.order_number);
    assert.equal(orderA.status, 'NEW');

    // Customer places Order B (later or separate order on same day)
    const orderBRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Priya Raman',
        customer_phone: '9840123456',
        notes: 'Cold curd rice please',
        payment_confirmed: true,
        items: [{ id: 6, quantity: 2 }] // 2x Curd Rice (item id 6)
      }
    });
    assert.equal(orderBRes.statusCode, 201);
    const orderB = orderBRes.data.data;
    assert.ok(orderB.order_number);
    assert.notEqual(orderA.order_number, orderB.order_number);

    // Customer re-opens / looks up Order A by order number
    const lookupA = await dispatchRequest(app.server, {
      path: `/api/orders/${orderA.order_number}`
    });
    assert.equal(lookupA.statusCode, 200);
    assert.equal(lookupA.data.data.order_number, orderA.order_number);
    assert.equal(lookupA.data.data.items.length, 1);
    assert.equal(lookupA.data.data.items[0].item_name, 'Plain Idli');

    // Customer re-opens / looks up Order B by order number
    const lookupB = await dispatchRequest(app.server, {
      path: `/api/orders/${orderB.order_number}`
    });
    assert.equal(lookupB.statusCode, 200);
    assert.equal(lookupB.data.data.order_number, orderB.order_number);
    assert.equal(lookupB.data.data.items.length, 1);
    assert.equal(lookupB.data.data.items[0].item_name, 'Curd Rice');

    // Staff updates Order A status to ACCEPTED then COMPLETED
    db.updateOrderStatus(orderA.id, 'ACCEPTED', 'staff');
    const statusAccepted = await dispatchRequest(app.server, {
      path: `/api/orders/${orderA.order_number}`
    });
    assert.equal(statusAccepted.data.data.status, 'ACCEPTED');

    db.updateOrderStatus(orderA.id, 'COMPLETED', 'staff');
    const statusCompleted = await dispatchRequest(app.server, {
      path: `/api/orders/${orderA.order_number}`
    });
    assert.equal(statusCompleted.data.data.status, 'COMPLETED');
  });

  await t.test('13. Kitchen Working Hours (8:00 AM - 9:00 PM) Enforcement', async () => {
    const kitchenStatusRes = await dispatchRequest(app.server, { path: '/api/kitchen-status' });
    assert.equal(kitchenStatusRes.statusCode, 200);
    assert.equal(kitchenStatusRes.data.data.hoursText, '8:00 AM – 9:00 PM (Daily)');
    assert.ok('isOpen' in kitchenStatusRes.data.data);
  });

  await t.test('14. Phone Validation Exactly 10 Digits', async () => {
    // 9 digits (invalid)
    const shortPhoneRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Short Phone',
        customer_phone: '984012345',
        payment_confirmed: true,
        items: [{ id: 1, quantity: 1 }]
      }
    });
    assert.equal(shortPhoneRes.statusCode, 400);
    assert.ok(shortPhoneRes.data.error.includes('10 digits'));

    // 11 digits (invalid)
    const longPhoneRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Long Phone',
        customer_phone: '98401234567',
        payment_confirmed: true,
        items: [{ id: 1, quantity: 1 }]
      }
    });
    assert.equal(longPhoneRes.statusCode, 400);
    assert.ok(longPhoneRes.data.error.includes('10 digits'));
  });

  await t.test('15. Direct Customer Payment Confirmation & Independent Stock Updates', async () => {
    const testPhone = '9876543210';
    
    // 15a. Direct order placement without OTP succeeds
    const directOrderRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Direct Buyer',
        customer_phone: testPhone,
        payment_confirmed: true,
        items: [{ id: 1, quantity: 1 }]
      }
    });
    assert.equal(directOrderRes.statusCode, 201);
    assert.ok(directOrderRes.data.success);
    assert.equal(directOrderRes.data.data.payment_status, 'Customer confirmed payment');

    // 15b. Independent stock update endpoint (PATCH /api/stock/:id) allows updating stock directly
    const stockUpdateRes = await dispatchRequest(app.server, {
      path: '/api/stock/1',
      method: 'PATCH',
      body: {
        stock: 45
      }
    });
    assert.equal(stockUpdateRes.statusCode, 200);
    assert.ok(stockUpdateRes.data.success);
    assert.equal(stockUpdateRes.data.data.stock, 45);

    // 15c. Independent stock endpoint prevents negative stock
    const negStockRes = await dispatchRequest(app.server, {
      path: '/api/stock/1',
      method: 'PATCH',
      body: {
        stock: -10
      }
    });
    assert.equal(negStockRes.statusCode, 200);
    assert.equal(negStockRes.data.data.stock, 0);

    // 15d. GET /api/stock returns stock overview
    const getStockRes = await dispatchRequest(app.server, {
      path: '/api/stock',
      method: 'GET'
    });
    assert.equal(getStockRes.statusCode, 200);
    assert.ok(getStockRes.data.success);
    assert.ok(Array.isArray(getStockRes.data.data.items));

    // 15e. Backend OTP generator endpoint remains ready for future activation
    const otpGenRes = await dispatchRequest(app.server, {
      path: '/api/otp/send',
      method: 'POST',
      body: { phone: testPhone }
    });
    assert.equal(otpGenRes.statusCode, 200);
    assert.ok(otpGenRes.data.success);

    // Restore item 1 stock for subsequent tests
    db.updateItemStock(1, { stock: 500, is_available: 1 });
  });

  await t.test('16. Real-time Cart Refresh Before Checkout', async () => {
    const refreshRes = await dispatchRequest(app.server, {
      path: '/api/cart/refresh',
      method: 'POST',
      body: {
        items: [
          { id: 1, quantity: 2 },
          { id: 6, quantity: 1 }
        ]
      }
    });

    assert.equal(refreshRes.statusCode, 200);
    assert.ok(refreshRes.data.success);
    assert.equal(refreshRes.data.refreshedItems.length, 2);
    // Plain idli = ₹40 * 2 = 80; Curd rice = ₹65 * 1 = 65 -> Total = 145
    assert.equal(refreshRes.data.total, 145);
  });

  await t.test('17. Customer Order Editing (Allowed when NEW, Rejected when ACCEPTED)', async () => {
    // Place new order
    const orderRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Editable Order Buyer',
        customer_phone: '9840998877',
        payment_confirmed: true,
        items: [{ id: 1, quantity: 1 }] // 1x Plain Idli (₹40)
      }
    });
    assert.equal(orderRes.statusCode, 201);
    const orderNum = orderRes.data.data.order_number;
    const orderId = orderRes.data.data.id;
    assert.equal(orderRes.data.data.total, 40);

    // Edit order while status is NEW (increase to 2 items)
    const editRes = await dispatchRequest(app.server, {
      path: `/api/orders/${orderNum}/edit`,
      method: 'PATCH',
      body: {
        items: [{ id: 1, quantity: 3 }], // 3x Plain Idli (₹120)
        notes: 'Made it 3 idlis'
      }
    });
    assert.equal(editRes.statusCode, 200);
    assert.ok(editRes.data.success);
    assert.equal(editRes.data.data.total, 120);
    assert.equal(editRes.data.reconciliation.priceDifference, 80);

    // Staff accepts order
    db.updateOrderStatus(orderId, 'ACCEPTED', 'staff');

    // Attempting to edit after ACCEPTED must be rejected with 403
    const editAcceptedRes = await dispatchRequest(app.server, {
      path: `/api/orders/${orderNum}/edit`,
      method: 'PATCH',
      body: {
        items: [{ id: 1, quantity: 1 }]
      }
    });
    assert.equal(editAcceptedRes.statusCode, 403);
    assert.equal(editAcceptedRes.data.code, 'ORDER_LOCKED');
  });

  await t.test('18. 200-User Concurrency & High Load Benchmark', async () => {
    // Set item 1 (Plain Idli) to 500 portions for concurrency benchmark
    db.updateItemStock(1, { stock: 500 });
    const startTime = Date.now();

    // 200 simultaneous users placing orders concurrently
    const CONCURRENT_USERS = 200;
    const requests = Array.from({ length: CONCURRENT_USERS }, (_, i) => {
      return dispatchRequest(app.server, {
        path: '/api/orders',
        method: 'POST',
        body: {
          customer_name: `Concurrent User ${i + 1}`,
          customer_phone: `910000${String(i + 1).padStart(4, '0')}`,
          payment_confirmed: true,
          items: [{ id: 1, quantity: 1 }]
        }
      });
    });

    const results = await Promise.all(requests);
    const durationMs = Date.now() - startTime;

    const successes = results.filter(r => r.statusCode === 201);
    const conflicts = results.filter(r => r.statusCode === 409);
    const errors = results.filter(r => r.statusCode >= 500);

    assert.equal(errors.length, 0, 'Zero 500 internal server errors under 200 concurrent users');
    assert.equal(successes.length, 200, 'All 200 simultaneous orders succeeded transactionally');

    // Confirm all 200 order numbers are unique
    const orderNumbers = new Set(successes.map(s => s.data.data.order_number));
    assert.equal(orderNumbers.size, 200, 'All 200 order numbers are strictly unique');

    // Verify stock was deducted exactly 200
    const finalStock = db.getMenuItemById(1).stock;
    assert.equal(finalStock, 300, 'Stock was deducted exactly 200 units with 0 overselling or undercounting');

    const ordersPerSec = Math.round((CONCURRENT_USERS / (durationMs / 1000)));
    console.log(`\n  >>> Concurrency Benchmark Result: 200 concurrent users executed in ${durationMs}ms (~${ordersPerSec} orders/sec). 100% transactional success. <<<\n`);
  });

  await t.test('19. Fast2SMS Integration, Format & API Key Security', async () => {
    const { sendOrderConfirmationSms } = require('../sms');

    // 19a. Verify /api/otp/send hides API Key from client response
    const otpRes = await dispatchRequest(app.server, {
      path: '/api/otp/send',
      method: 'POST',
      body: { phone: '9003884444' }
    });

    assert.equal(otpRes.statusCode, 200);
    assert.ok(otpRes.data.success);
    assert.equal(otpRes.data.data.phone, '9003884444');
    // Ensure API Key is never leaked
    const rawResString = JSON.stringify(otpRes.data);
    assert.equal(rawResString.includes(process.env.SMS_API_KEY), false, 'SMS_API_KEY must never be present in API responses');

    // 19b. Verify Sri Eshwar College & Amenity Center SMS message formatting
    const sampleOrder = {
      order_number: '50001',
      customer_name: 'Test Customer',
      customer_phone: '9003884444',
      total: 120,
      payment_status: 'Customer confirmed payment',
      items: [
        { item_name: 'Idli (2 pcs)', quantity: 2 },
        { item_name: 'Filter Coffee', quantity: 1 }
      ]
    };

    const smsSummary = await sendOrderConfirmationSms(sampleOrder);
    assert.ok(smsSummary.formattedMessage.includes('Sri Eshwar College, Coimbatore'));
    assert.ok(smsSummary.formattedMessage.includes('Amenity Center'));
    assert.ok(smsSummary.formattedMessage.includes('2x Idli (2 pcs)'));
    assert.ok(smsSummary.formattedMessage.includes('1x Filter Coffee'));
    assert.ok(smsSummary.formattedMessage.includes('Total: ₹120'));
    assert.ok(smsSummary.formattedMessage.includes('Customer confirmed payment'));
  });

  await t.test('20. Counter Staff Stock Quantity Management, Permissions & Error Handling', async () => {
    // 20a. Authenticate as Counter Staff user (role: counter_staff)
    const staffLoginRes = await dispatchRequest(app.server, {
      path: '/api/auth/login',
      method: 'POST',
      body: { username: 'staff', password: 'counter123' }
    });
    assert.equal(staffLoginRes.statusCode, 200);
    assert.ok(staffLoginRes.data.token);
    assert.equal(staffLoginRes.data.user.role, 'counter_staff');
    assert.equal(staffLoginRes.data.user.username, 'staff');

    const counterToken = staffLoginRes.data.token;
    const initialItem1 = db.getMenuItemById(1);
    const originalStock = initialItem1.stock;

    // 20b. Counter staff increases stock quantity (+20 portions)
    const increaseRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/1',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${counterToken}` },
      body: { stock: originalStock + 20 }
    });
    assert.equal(increaseRes.statusCode, 200);
    assert.ok(increaseRes.data.success);
    assert.equal(increaseRes.data.data.stock, originalStock + 20);
    assert.equal(db.getMenuItemById(1).stock, originalStock + 20);

    // 20c. Counter staff immediately views updated stock via inventory endpoint
    const invRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory',
      method: 'GET',
      headers: { 'authorization': `Bearer ${counterToken}` }
    });
    assert.equal(invRes.statusCode, 200);
    const item1InInv = invRes.data.data.items.find(it => it.id === 1);
    assert.equal(item1InInv.stock, originalStock + 20);

    // 20d. Counter staff decreases stock quantity (-40 portions)
    const decreaseRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/1',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${counterToken}` },
      body: { stock: originalStock - 20 }
    });
    assert.equal(decreaseRes.statusCode, 200);
    assert.ok(decreaseRes.data.success);
    assert.equal(decreaseRes.data.data.stock, originalStock - 20);
    assert.equal(db.getMenuItemById(1).stock, originalStock - 20);

    // 20e. Verify audit log captures counter staff username and adjustment
    const logs = db.getInventoryLogs(10);
    const staffAuditLog = logs.find(l => l.item_id === 1 && l.staff_username === 'staff');
    assert.ok(staffAuditLog, 'Audit log must record staff username for stock update');
    assert.equal(staffAuditLog.staff_username, 'staff');
    assert.equal(staffAuditLog.reason, 'STAFF_MANUAL_ADJUST');

    // 20f. Clear error handling: Non-existent item returns 404
    const notFoundRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/99999',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${counterToken}` },
      body: { stock: 10 }
    });
    assert.equal(notFoundRes.statusCode, 404);
    assert.equal(notFoundRes.data.success, false);
    assert.ok(notFoundRes.data.error.includes('Menu item not found'));

    // 20g. Clear error handling: Invalid non-numeric stock returns 400
    const invalidStockRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/1',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${counterToken}` },
      body: { stock: 'invalid_number' }
    });
    assert.equal(invalidStockRes.statusCode, 400);
    assert.equal(invalidStockRes.data.success, false);
    assert.ok(invalidStockRes.data.error.includes('valid number'));

    // 20h. Clear error handling: Missing stock parameter returns 400
    const emptyBodyRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/1',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${counterToken}` },
      body: {}
    });
    assert.equal(emptyBodyRes.statusCode, 400);
    assert.equal(emptyBodyRes.data.success, false);

    // 20i. Clear error handling: Unauthenticated request returns 401
    const unauthUpdateRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/1',
      method: 'PATCH',
      body: { stock: 10 }
    });
    assert.equal(unauthUpdateRes.statusCode, 401);

    // 20j. Permissions for other roles intact: Admin (sigma) can also update stock
    const adminStockRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory/1',
      method: 'PATCH',
      headers: { 'authorization': `Bearer ${staffToken}` },
      body: { stock: originalStock }
    });
    assert.equal(adminStockRes.statusCode, 200);
    assert.ok(adminStockRes.data.success);
    assert.equal(adminStockRes.data.data.stock, originalStock);

    // Restore item 1 original stock
    db.updateItemStock(1, { stock: originalStock, is_available: 1 });
  });

  await t.test('21. Egg Rice Image & Low Stock (<10) Notification Threshold', async () => {
    // Verify Egg Rice has the dedicated image path
    const menuRes = await dispatchRequest(app.server, { path: '/api/menu' });
    assert.equal(menuRes.statusCode, 200);
    const eggRice = menuRes.data.data.find(it => it.name === 'Egg Rice');
    assert.ok(eggRice, 'Egg Rice should exist in menu');
    assert.equal(eggRice.image_url, '/assets/egg-rice.jpg');

    const imgRes = await dispatchRequest(app.server, { path: '/assets/egg-rice.jpg' });
    assert.equal(imgRes.statusCode, 200);

    // Login as counter staff and drop Egg Rice stock below 10
    const loginRes = await dispatchRequest(app.server, {
      path: '/api/auth/login',
      method: 'POST',
      body: { username: 'staff', password: 'counter123' }
    });
    const token = loginRes.data.token;
    const origStock = eggRice.stock;

    const updRes = await dispatchRequest(app.server, {
      path: `/api/staff/inventory/${eggRice.id}`,
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}` },
      body: { stock: 8 }
    });
    assert.equal(updRes.statusCode, 200);
    assert.equal(updRes.data.data.stock, 8);

    const invRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory',
      method: 'GET',
      headers: { authorization: `Bearer ${token}` }
    });
    assert.equal(invRes.statusCode, 200);
    assert.equal(invRes.data.data.lowStockThreshold, 10);
    assert.ok(invRes.data.data.lowStockItems.some(it => it.id === eggRice.id && it.stock === 8));

    // Restore original stock
    db.updateItemStock(eggRice.id, { stock: origStock, is_available: 1 });
  });

  await t.test('22. Inventory API parses slots as arrays & counter staff can update any stock level anytime', async () => {
    const loginRes = await dispatchRequest(app.server, {
      path: '/api/auth/login',
      method: 'POST',
      body: { username: 'staff', password: 'counter123' }
    });
    assert.equal(loginRes.statusCode, 200);
    const token = loginRes.data.token;

    const invRes = await dispatchRequest(app.server, {
      path: '/api/staff/inventory',
      method: 'GET',
      headers: { authorization: `Bearer ${token}` }
    });
    assert.equal(invRes.statusCode, 200);
    const items = invRes.data.data.items;
    assert.ok(items.length > 0, 'Inventory should return all menu items');
    for (const item of items) {
      assert.ok(Array.isArray(item.slots), `Item "${item.name}" slots must be a parsed array`);
    }

    // Pick an item with stock >= 10 (or set it to 25 first) and verify counter staff can update it anytime
    const target = items[0];
    const origStock = target.stock;

    const setHigh = await dispatchRequest(app.server, {
      path: `/api/staff/inventory/${target.id}`,
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}` },
      body: { stock: 25, is_available: 1 }
    });
    assert.equal(setHigh.statusCode, 200);
    assert.equal(setHigh.data.data.stock, 25);

    // Update from 25 -> 60 (above threshold, anytime update)
    const setHigher = await dispatchRequest(app.server, {
      path: `/api/staff/inventory/${target.id}`,
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}` },
      body: { stock: 60, is_available: 1 }
    });
    assert.equal(setHigher.statusCode, 200);
    assert.equal(setHigher.data.data.stock, 60);

    // Restore original stock
    db.updateItemStock(target.id, { stock: origStock, is_available: origStock > 0 ? 1 : 0 });
  });

  await t.test('23. Combined counter portal and authenticated order sync', async () => {
    const userHtmlRes = await dispatchRequest(app.server, { path: '/' });
    assert.equal(userHtmlRes.statusCode, 200);
    assert.ok(userHtmlRes.data.includes('id="tabStaff"'));
    assert.ok(userHtmlRes.data.includes('id="staffLoginModal"'));
    assert.ok(userHtmlRes.data.includes('/js/staff.js'));

    const adminHtmlRes = await dispatchRequest(app.server, { path: '/admin' });
    assert.equal(adminHtmlRes.statusCode, 302);
    assert.equal(adminHtmlRes.headers.Location, '/#counter');
    const unauthenticated = await dispatchRequest(app.server, { path: '/api/staff/orders' });
    assert.equal(unauthenticated.statusCode, 401);

    // Place order as customer (users frontend) and verify it appears in admin orders API
    const orderRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Netlify Test User',
        customer_phone: '9876543210',
        items: [{ id: 1, quantity: 1 }],
        payment_confirmed: true
      }
    });
    assert.equal(orderRes.statusCode, 201);
    const createdOrderId = orderRes.data.data.id;

    const loginRes = await dispatchRequest(app.server, {
      path: '/api/auth/login',
      method: 'POST',
      body: { username: 'staff', password: 'counter123' }
    });
    assert.equal(loginRes.statusCode, 200);

    const staffOrdersRes = await dispatchRequest(app.server, {
      path: '/api/staff/orders',
      method: 'GET',
      headers: { authorization: `Bearer ${loginRes.data.token}` }
    });
    assert.equal(staffOrdersRes.statusCode, 200);
    assert.ok(
      staffOrdersRes.data.data.some(o => o.id === createdOrderId && o.status === 'NEW'),
      'Order placed on users/ must appear in admin /api/staff/orders'
    );
  });

  await t.test('24. Compulsory money payment confirmation is enforced on API and HTML', async () => {
    const unpaidRes = await dispatchRequest(app.server, {
      path: '/api/orders',
      method: 'POST',
      body: {
        customer_name: 'Unpaid Test',
        customer_phone: '9876543210',
        items: [{ id: 1, quantity: 1 }]
      }
    });
    assert.equal(unpaidRes.statusCode, 400);
    assert.equal(unpaidRes.data.code, 'PAYMENT_REQUIRED');

    const fsMod = require('node:fs');
    const publicHtml = fsMod.readFileSync('public/index.html', 'utf8');
    const usersHtml = fsMod.readFileSync('USERS/index.html', 'utf8');
    assert.ok(publicHtml.includes('id="paymentConfirmedCheckbox"'), 'public/index.html must include compulsory payment checkbox');
    assert.ok(usersHtml.includes('id="paymentConfirmedCheckbox"'), 'USERS/index.html must include compulsory payment checkbox');
  });
});