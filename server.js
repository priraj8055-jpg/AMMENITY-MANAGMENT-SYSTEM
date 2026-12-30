// server.js - High-performance, zero-dependency Node.js HTTP & Real-time SSE Server
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const QRCode = require('qrcode');
const FoodCenterDB = require('./db');
const { createSessionToken, verifySessionToken } = require('./auth');
const { sendFast2SmsOtp, sendOrderConfirmationSms } = require('./sms');

// Load environment variables from .env if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  try {
    const envContent = fs.readFileSync(envPath, 'utf8');
    for (const line of envContent.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    }
  } catch (e) {
    // Ignore reading error
  }
}

const PORT = parseInt(process.env.PORT, 10) || 3000;
const USERS_DIR = path.join(__dirname, 'users');
const ADMIN_DIR = path.join(__dirname, 'admin');
const PUBLIC_DIR = path.join(__dirname, 'public');

// MIME types for static assets
const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

// Kitchen hours are measured in India time on every hosting platform.
function getKitchenStatus(dateObj = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(dateObj).map(part => [part.type, part.value]));
  const timeInMinutes = Number(parts.hour) * 60 + Number(parts.minute);
  const isOpen = timeInMinutes >= 8 * 60 && timeInMinutes < 21 * 60;
  return {
    isOpen,
    status: isOpen ? 'Active' : 'Closed',
    hoursText: '8:00 AM – 9:00 PM (Daily)',
    message: isOpen ? 'Kitchen Active • Accepting Orders' : 'Kitchen Closed • Operating Hours: 8:00 AM – 9:00 PM'
  };
}

function createServer(dbInstance = null) {
  const db = dbInstance || new FoodCenterDB();
  const sseClients = new Set();

  // Broadcast event to all active SSE subscribers
  function broadcast(eventType, data) {
    // Public events only signal changes. Staff fetch details through authenticated APIs.
    const payload = eventType.startsWith('order:') ? { changed: true } : data;
    const message = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(message);
      } catch (err) {
        sseClients.delete(client);
      }
    }
  }

  // Periodic SSE keep-alive heartbeat
  const heartbeatInterval = setInterval(() => {
    for (const client of sseClients) {
      try {
        client.write(': heartbeat\n\n');
      } catch (err) {
        sseClients.delete(client);
      }
    }
  }, 15000);

// SMS notification dispatcher
async function sendOrderSmsNotification(order) {
  try {
    return await sendOrderConfirmationSms(order);
  } catch (err) {
    console.warn(`[SMS Notification Error] ${err.message}`);
    return {
      sent: false,
      configured: Boolean(process.env.SMS_PROVIDER),
      error: err.message
    };
  }
}
  function sendJson(res, statusCode, data, headers = {}) {
    const jsonStr = JSON.stringify(data);
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=UTF-8',
      'Content-Length': Buffer.byteLength(jsonStr),
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      ...headers
    });
    res.end(jsonStr);
  }

  // Helper to parse JSON request bodies
  function parseJsonBody(req) {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 25e6) { // 25MB limit for base64 image uploads
          req.destroy();
          reject(new Error('Request entity too large'));
        }
      });
      req.on('end', () => {
        if (!body.trim()) {
          resolve({});
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          const err = new Error('Invalid JSON format');
          err.status = 400;
          reject(err);
        }
      });
      req.on('error', reject);
    });
  }

  // Helper to extract authenticated staff from Authorization header or cookie
  function getStaffUser(req) {
    const authHeader = req.headers['authorization'];
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.headers.cookie) {
      const match = req.headers.cookie.match(/fc_token=([^;]+)/);
      if (match) token = match[1];
    }

    if (!token) return null;
    return verifySessionToken(token);
  }

  // Static file handler (serves users/ at root and admin/ at /admin)
  function serveStatic(req, res, pathname) {
    if (pathname === '/admin' || pathname === '/admin/') {
      res.writeHead(302, { Location: '/#counter', 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    let baseDir = PUBLIC_DIR;
    let relPath = pathname;

    if ((pathname === '/admin' || pathname.startsWith('/admin/')) && fs.existsSync(ADMIN_DIR)) {
      baseDir = ADMIN_DIR;
      relPath = pathname === '/admin' || pathname === '/admin/' ? '/index.html' : pathname.slice('/admin'.length);
    }

    let safePath = relPath === '/' ? '/index.html' : relPath;
    try { safePath = decodeURIComponent(safePath); } catch (e) {}
    safePath = path.normalize(safePath).replace(/^(\.\.[\/\\])+/, '');
    const filePath = path.join(baseDir, safePath);

    if (!filePath.startsWith(baseDir)) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        const indexPath = path.join(baseDir, 'index.html');
        fs.readFile(indexPath, (fallbackErr, content) => {
          if (fallbackErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not Found');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
          res.end(content);
        });
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stats.size,
        'Cache-Control': 'no-cache'
      });

      const readStream = fs.createReadStream(filePath);
      readStream.pipe(res);
    });
  }

  const server = http.createServer(async (req, res) => {
    // Enable CORS preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS'
      });
      res.end();
      return;
    }

    const host = req.headers.host || `localhost:${PORT}`;
    const parsedUrl = new URL(req.url, `http://${host}`);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    try {
      // -------------------------------------------------------------
      // REAL-TIME SERVER-SENT EVENTS (SSE)
      // -------------------------------------------------------------
      if (pathname === '/api/events' && method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
          'Access-Control-Allow-Origin': '*'
        });
        res.write(': connected\n\n');
        sseClients.add(res);

        req.on('close', () => {
          sseClients.delete(res);
        });
        return;
      }

      // -------------------------------------------------------------
      // PUBLIC CUSTOMER API ENDPOINTS
      // -------------------------------------------------------------

      // GET /health or /api/health - Health check for hosting providers
      if ((pathname === '/health' || pathname === '/api/health') && method === 'GET') {
        return sendJson(res, 200, { status: 'ok', timestamp: new Date().toISOString() });
      }

      // GET /api/info - Food Center details & Live Kitchen Status
      if (pathname === '/api/info' && method === 'GET') {
        const info = db.getFoodCenterInfo();
        const kitchen = getKitchenStatus();
        return sendJson(res, 200, {
          data: {
            ...info,
            opening_hours: kitchen.hoursText,
            kitchen
          }
        });
      }

      // GET /api/kitchen-status - Dedicated kitchen status endpoint
      if (pathname === '/api/kitchen-status' && method === 'GET') {
        return sendJson(res, 200, { data: getKitchenStatus() });
      }

      // GET /api/categories - Menu categories / slots
      if (pathname === '/api/categories' && method === 'GET') {
        const categories = db.getCategories();
        return sendJson(res, 200, { data: categories });
      }

      // GET /api/menu - Menu items with current stock & availability
      if (pathname === '/api/menu' && method === 'GET') {
        const slot = parsedUrl.searchParams.get('category') || parsedUrl.searchParams.get('slot');
        const items = db.getMenuItems(slot);
        return sendJson(res, 200, { data: items });
      }

      // GET /api/menu/:id - Single menu item
      const menuItemMatch = pathname.match(/^\/api\/menu\/(\d+)$/);
      if (menuItemMatch && method === 'GET') {
        const item = db.getMenuItemById(parseInt(menuItemMatch[1], 10));
        if (!item) return sendJson(res, 404, { error: 'Item not found' });
        return sendJson(res, 200, { data: item });
      }

      // GET /api/stock - Independent stock overview (items, low stock, out of stock)
      if (pathname === '/api/stock' && method === 'GET') {
        const inventory = db.getInventoryStatus();
        return sendJson(res, 200, { success: true, data: inventory });
      }

      // PATCH /api/stock/:id or POST /api/stock/:id - Direct stock update endpoint for independent Update Stock section
      const stockUpdateMatch = pathname.match(/^\/api\/stock\/(\d+)$/);
      if (stockUpdateMatch && (method === 'PATCH' || method === 'POST')) {
        const itemId = parseInt(stockUpdateMatch[1], 10);
        const body = await parseJsonBody(req);

        if (body.stock === undefined && body.is_available === undefined) {
          return sendJson(res, 400, { success: false, error: 'stock or is_available parameter is required' });
        }

        try {
          const updatedItem = db.updateItemStock(itemId, {
            stock: body.stock !== undefined ? body.stock : null,
            is_available: body.is_available !== undefined ? body.is_available : null,
            reason: body.reason || 'INDEPENDENT_STOCK_UPDATE',
            staffUsername: body.updated_by || 'independent_user'
          });

          const updatedInventory = db.getMenuItems();
          broadcast('inventory:update', {
            updatedItemId: itemId,
            item: updatedItem,
            items: updatedInventory
          });

          return sendJson(res, 200, {
            success: true,
            message: `Stock updated for ${updatedItem.name} to ${updatedItem.stock} portions.`,
            data: updatedItem
          });
        } catch (stockErr) {
          return sendJson(res, stockErr.status || 400, {
            success: false,
            error: stockErr.message
          });
        }
      }

      // POST /api/otp/send - Send short, expiring, single-use OTP for mobile verification
      if (pathname === '/api/otp/send' && method === 'POST') {
        const body = await parseJsonBody(req);
        const { phone } = body;
        if (!phone) {
          return sendJson(res, 400, { success: false, error: 'Phone number is required.' });
        }

        try {
          const otpResult = db.createPhoneOtp(phone);
          const rawProvider = (process.env.SMS_PROVIDER || 'DEVELOPMENT').toUpperCase();
          const isDevMode = rawProvider === 'DEVELOPMENT' || 
                            rawProvider === 'CONSOLE' || 
                            process.env.SMS_DEV_MODE === 'true';

          // Print OTP prominently in the Node.js server terminal during development
          if (isDevMode) {
            console.log('\n============================================================');
            console.log(' [DEVELOPMENT MODE - OTP CODE GENERATED]');
            console.log(` Customer Mobile : +91 ${otpResult.phone}`);
            console.log(` Verification OTP: >>> ${otpResult.otpCode} <<<`);
            console.log(' Validity        : 5 Minutes (Single-use)');
            console.log(' SMS Status      : Simulated (Real SMS disabled in dev mode)');
            console.log('============================================================\n');
          } else {
            console.log(`[SMS OTP Dispatch] To: +91 ${otpResult.phone} | Code: ${otpResult.otpCode}`);
          }

          let providerDispatch = null;
          if (rawProvider === 'FAST2SMS' && !isDevMode && process.env.NODE_ENV !== 'test') {
            try {
              providerDispatch = await sendFast2SmsOtp(otpResult.phone, otpResult.otpCode);
              console.log(`[Fast2SMS OTP Result] Status: ${providerDispatch.sent ? 'Sent' : 'Notice/Pending'} - ${providerDispatch.message}`);
            } catch (smsErr) {
              console.error(`[Fast2SMS Error] Failed to send OTP: ${smsErr.message}`);
            }
          }

          // In dev/test, include devOtp so testing is always seamless
          const isDevOrSetup = isDevMode || process.env.NODE_ENV === 'test' || !providerDispatch || !providerDispatch.sent;

          return sendJson(res, 200, {
            success: true,
            message: `OTP sent successfully to +91 ${otpResult.phone}. Valid for 5 minutes.`,
            devOtp: isDevOrSetup ? otpResult.otpCode : undefined,
            data: {
              phone: otpResult.phone,
              validMinutes: otpResult.validMinutes,
              devOtp: isDevOrSetup ? otpResult.otpCode : undefined,
              provider: isDevMode ? 'DEVELOPMENT' : (rawProvider || 'LOCAL'),
              mode: isDevMode ? 'development' : 'production',
              providerStatus: isDevMode ? 'simulated' : (providerDispatch ? (providerDispatch.sent ? 'sent' : 'notice') : 'local'),
              providerNotice: providerDispatch?.requiresSetup || providerDispatch?.message || null
            }
          });
        } catch (otpErr) {
          return sendJson(res, otpErr.status || 400, { success: false, error: otpErr.message });
        }
      }

      // POST /api/cart/refresh - Fresh cart recalculation against current live server inventory and prices
      if (pathname === '/api/cart/refresh' && method === 'POST') {
        const body = await parseJsonBody(req);
        const items = Array.isArray(body.items) ? body.items : [];

        let subtotal = 0;
        const refreshedItems = [];
        const unavailableItems = [];

        for (const item of items) {
          const menuItem = db.getMenuItemById(item.id);
          if (!menuItem || menuItem.price === null || menuItem.is_available === 0 || menuItem.stock <= 0) {
            unavailableItems.push({
              id: item.id,
              name: menuItem ? menuItem.name : `Item #${item.id}`,
              reason: 'Item is currently unavailable or out of stock.'
            });
            continue;
          }

          const requestedQty = parseInt(item.quantity, 10) || 1;
          const validQty = Math.min(requestedQty, menuItem.stock);
          const lineTotal = Math.round(menuItem.price * validQty * 100) / 100;
          subtotal += lineTotal;

          refreshedItems.push({
            id: menuItem.id,
            name: menuItem.name,
            price: menuItem.price,
            stock: menuItem.stock,
            quantity: validQty,
            subtotal: lineTotal,
            stockAdjusted: validQty < requestedQty
          });
        }

        subtotal = Math.round(subtotal * 100) / 100;
        return sendJson(res, 200, {
          success: true,
          refreshedItems,
          unavailableItems,
          total: subtotal,
          data: {
            items: refreshedItems,
            refreshedItems,
            unavailableItems,
            subtotal,
            total: subtotal
          }
        });
      }

      // PATCH /api/orders/:idOrNumber/edit - Edit unaccepted order before counter staff accepts it
      const orderEditMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9\-]+)\/edit$/);
      if (orderEditMatch && method === 'PATCH') {
        const identifier = orderEditMatch[1];
        if (/^\d+$/.test(identifier)) return sendJson(res, 404, { error: 'Order not found' });
        const body = await parseJsonBody(req);
        try {
          const editResult = db.editCustomerOrder(identifier, body);

          broadcast('order:status', {
            orderId: editResult.order.id,
            orderNumber: editResult.order.order_number,
            status: editResult.order.status,
            order: editResult.order
          });
          const updatedInventory = db.getMenuItems();
          broadcast('inventory:update', { items: updatedInventory });

          return sendJson(res, 200, {
            success: true,
            message: 'Order updated successfully.',
            data: editResult.order,
            reconciliation: editResult
          });
        } catch (editErr) {
          return sendJson(res, editErr.status || 400, {
            success: false,
            code: editErr.status === 403 ? 'ORDER_LOCKED' : (editErr.code || 'ORDER_EDIT_FAILED'),
            error: editErr.message,
            details: editErr.details
          });
        }
      }

      // POST /api/orders - Checkout & place an order
      if (pathname === '/api/orders' && method === 'POST') {
        const body = await parseJsonBody(req);

        // Check kitchen operational hours (8:00 AM - 9:00 PM) unless bypassed for testing with header
        const bypassKitchenHours = req.headers['x-bypass-kitchen-hours'] === 'true' || process.env.BYPASS_KITCHEN_HOURS === 'true';
        const kitchen = getKitchenStatus();
        if (!kitchen.isOpen && !bypassKitchenHours) {
          return sendJson(res, 403, {
            success: false,
            code: 'KITCHEN_CLOSED',
            error: 'The kitchen is currently Closed (Hours: 8:00 AM – 9:00 PM). Orders cannot be placed at this time.'
          });
        }

        // OTP verification step is removed from this checkout flow (can be added in a future development phase)
        const enforceOtp = req.headers['x-enforce-otp'] === 'true' || process.env.ENFORCE_OTP === 'true';
        if (enforceOtp && body.otp_code) {
          try {
            db.verifyPhoneOtp(body.customer_phone, body.otp_code);
          } catch (otpErr) {
            return sendJson(res, otpErr.status || 400, {
              success: false,
              code: 'INVALID_OTP',
              error: otpErr.message
            });
          }
        }

        if (body.payment_confirmed !== true) {
          return sendJson(res, 400, {
            success: false,
            code: 'PAYMENT_REQUIRED',
            error: 'Payment confirmation is compulsory before placing an order.'
          });
        }

        try {
          body.payment_status = 'Customer confirmed payment';
          const order = db.placeOrder(body);

          // Dispatch short SMS notification logic (Sri Eshwar College format)
          const smsResult = await sendOrderSmsNotification(order);

          // Broadcast real-time events to all clients
          broadcast('order:new', { order });
          const updatedInventory = db.getMenuItems();
          broadcast('inventory:update', { items: updatedInventory });

          return sendJson(res, 201, {
            success: true,
            message: 'Order placed successfully! Please collect at Counter #1 when completed.',
            data: order,
            sms: smsResult
          });
        } catch (orderErr) {
          if (orderErr.code === 'INSUFFICIENT_STOCK') {
            return sendJson(res, 409, {
              success: false,
              code: 'INSUFFICIENT_STOCK',
              error: orderErr.message,
              details: orderErr.details
            });
          }
          return sendJson(res, orderErr.status || 400, {
            success: false,
            error: orderErr.message
          });
        }
      }

      // GET /api/orders/:idOrNumber - Track order status & view receipt
      const orderLookupMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9\-]+)$/);
      if (orderLookupMatch && method === 'GET') {
        const identifier = orderLookupMatch[1];
        // Check order number first (supports 5-digit number, alphanumeric, ORD-xxx)
        let order = db.getOrderByNumber(identifier);

        if (!order) {
          return sendJson(res, 404, { error: 'Order not found' });
        }
        return sendJson(res, 200, { data: order });
      }

      // GET /api/qr - Common QR Code for public food ordering
      if (pathname === '/api/qr' && method === 'GET') {
        // Detect protocol and host
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const currentHost = req.headers.host || `localhost:${PORT}`;
        const defaultPublicUrl = `${proto}://${currentHost}/#order`;
        const targetUrl = parsedUrl.searchParams.get('url') || defaultPublicUrl;
        const format = parsedUrl.searchParams.get('format') || 'json';

        if (format === 'svg') {
          const svgStr = await QRCode.toString(targetUrl, { type: 'svg', margin: 2 });
          res.writeHead(200, {
            'Content-Type': 'image/svg+xml',
            'Cache-Control': 'no-cache'
          });
          return res.end(svgStr);
        } else if (format === 'download') {
          const pngBuffer = await QRCode.toBuffer(targetUrl, { width: 512, margin: 2 });
          res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Disposition': 'attachment; filename="food-center-ordering-qr.png"',
            'Content-Length': pngBuffer.length
          });
          return res.end(pngBuffer);
        } else if (format === 'png' || format === 'image') {
          const pngBuffer = await QRCode.toBuffer(targetUrl, { width: 350, margin: 2 });
          res.writeHead(200, {
            'Content-Type': 'image/png',
            'Cache-Control': 'no-cache',
            'Content-Length': pngBuffer.length
          });
          return res.end(pngBuffer);
        } else {
          // Default: data URL or JSON
          const dataUrl = await QRCode.toDataURL(targetUrl, { width: 350, margin: 2 });
          return sendJson(res, 200, {
            targetUrl,
            qrDataUrl: dataUrl
          });
        }
      }

      // -------------------------------------------------------------
      // AUTHENTICATION ENDPOINTS
      // -------------------------------------------------------------

      // POST /api/auth/login - Staff login
      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await parseJsonBody(req);
        const { username, password } = body;
        if (!username || !password) {
          return sendJson(res, 400, { error: 'Username and password are required' });
        }

        const user = db.authenticateStaff(username.trim(), password);
        if (!user) {
          return sendJson(res, 401, { error: 'Invalid username or password' });
        }

        const token = createSessionToken(user);
        return sendJson(res, 200, {
          success: true,
          token,
          user: {
            id: user.id,
            username: user.username,
            displayName: user.display_name,
            role: user.role
          }
        }, {
          'Set-Cookie': `fc_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`
        });
      }

      // GET /api/auth/me - Verify current staff session
      if (pathname === '/api/auth/me' && method === 'GET') {
        const user = getStaffUser(req);
        if (!user) {
          return sendJson(res, 401, { error: 'Not authenticated' });
        }
        return sendJson(res, 200, { user });
      }

      // POST /api/auth/logout - Logout
      if (pathname === '/api/auth/logout' && method === 'POST') {
        return sendJson(res, 200, { success: true }, {
          'Set-Cookie': 'fc_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'
        });
      }

      // -------------------------------------------------------------
      // PROTECTED COUNTER STAFF & ADMIN API ENDPOINTS
      // -------------------------------------------------------------

      if (pathname.startsWith('/api/staff/')) {
        const staff = getStaffUser(req);
        if (!staff) {
          return sendJson(res, 401, { error: 'Staff authentication required' });
        }

        // GET /api/staff/orders - List all orders with filters
        if (pathname === '/api/staff/orders' && method === 'GET') {
          const status = parsedUrl.searchParams.get('status');
          const search = parsedUrl.searchParams.get('search') || '';
          const orders = db.listOrders({ status, search });
          return sendJson(res, 200, { data: orders }, { 'Cache-Control': 'no-store' });
        }

        // PATCH /api/staff/orders/:id/status - Update order status (with auto restock on cancel)
        const orderStatusMatch = pathname.match(/^\/api\/staff\/orders\/(\d+)\/status$/);
        if (orderStatusMatch && method === 'PATCH') {
          const orderId = parseInt(orderStatusMatch[1], 10);
          const body = await parseJsonBody(req);
          const { status, reason, payment_status } = body;

          const result = db.updateOrderStatus(orderId, status, staff.username, reason, payment_status || null);

          broadcast('order:status', {
            orderId: result.order.id,
            orderNumber: result.order.order_number,
            status: result.order.status,
            payment_status: result.order.payment_status,
            order: result.order,
            stockRestored: result.stockRestored
          });

          if (result.stockRestored) {
            const updatedInventory = db.getMenuItems();
            broadcast('inventory:update', { items: updatedInventory });
          }

          return sendJson(res, 200, {
            success: true,
            data: result.order,
            stockRestored: result.stockRestored
          });
        }

        // PATCH /api/staff/orders/:id/paid - Mark order as paid
        const orderPaidMatch = pathname.match(/^\/api\/staff\/orders\/(\d+)\/paid$/);
        if (orderPaidMatch && method === 'PATCH') {
          const orderId = parseInt(orderPaidMatch[1], 10);
          const result = db.updateOrderStatus(orderId, 'PAID', staff.username, '', 'PAID');

          broadcast('order:status', {
            orderId: result.order.id,
            orderNumber: result.order.order_number,
            status: result.order.status,
            payment_status: result.order.payment_status,
            order: result.order,
            stockRestored: result.stockRestored
          });

          return sendJson(res, 200, {
            success: true,
            data: result.order
          });
        }

        // GET /api/staff/inventory - Inventory overview (low & out of stock)
        if (pathname === '/api/staff/inventory' && method === 'GET') {
          const inventory = db.getInventoryStatus();
          return sendJson(res, 200, { data: inventory });
        }

        // POST /api/staff/menu - Add New Dish
        if (pathname === '/api/staff/menu' && method === 'POST') {
          const body = await parseJsonBody(req);
          const newDish = db.addMenuItem(body);
          const updatedInventory = db.getMenuItems();
          broadcast('inventory:update', { items: updatedInventory });
          return sendJson(res, 201, {
            success: true,
            data: newDish
          });
        }

        // PUT/PATCH /api/staff/menu/:id - Edit Dish / Update Price Settings (Expenditure, Profit, Total)
        const staffMenuMatch = pathname.match(/^\/api\/staff\/menu\/(\d+)$/);
        if (staffMenuMatch && (method === 'PATCH' || method === 'PUT')) {
          const itemId = parseInt(staffMenuMatch[1], 10);
          const body = await parseJsonBody(req);
          const updatedDish = db.updateMenuItem(itemId, body);
          const updatedInventory = db.getMenuItems();
          broadcast('inventory:update', { items: updatedInventory });
          return sendJson(res, 200, {
            success: true,
            data: updatedDish
          });
        }

        // DELETE /api/staff/menu/:id - Delete Dish
        if (staffMenuMatch && method === 'DELETE') {
          const itemId = parseInt(staffMenuMatch[1], 10);
          const result = db.deleteMenuItem(itemId);
          const updatedInventory = db.getMenuItems();
          broadcast('inventory:update', { items: updatedInventory });
          return sendJson(res, 200, {
            success: true,
            data: result
          });
        }

        // POST /api/staff/upload-image - Upload dish image with preview
        if (pathname === '/api/staff/upload-image' && method === 'POST') {
          const body = await parseJsonBody(req);
          const { filename, dataUrl } = body;
          if (!dataUrl || !dataUrl.includes('base64,')) {
            return sendJson(res, 400, { error: 'Valid image base64 dataUrl is required' });
          }

          const base64Data = dataUrl.split(';base64,').pop();
          const extMatch = dataUrl.match(/^data:image\/([a-zA-Z0-9\+\-\.]+);/);
          const ext = extMatch ? `.${extMatch[1].replace('jpeg', 'jpg')}` : '.jpg';
          const cleanName = (filename || 'dish-upload').toLowerCase().replace(/[^a-z0-9\-]/g, '-').slice(0, 30);
          const finalFilename = `upload-${Date.now()}-${cleanName}${ext}`;
          const imgBuf = Buffer.from(base64Data, 'base64');
          const targetPath = path.join(PUBLIC_DIR, 'assets', finalFilename);
          fs.writeFileSync(targetPath, imgBuf);
          if (fs.existsSync(path.join(ADMIN_DIR, 'assets'))) {
            fs.writeFileSync(path.join(ADMIN_DIR, 'assets', finalFilename), imgBuf);
          }

          return sendJson(res, 201, {
            success: true,
            imageUrl: `/assets/${finalFilename}`,
            filename: finalFilename
          });
        }

        // PATCH/PUT/POST /api/staff/inventory/:id - Adjust stock or toggle availability
        const inventoryItemMatch = pathname.match(/^\/api\/staff\/inventory\/(\d+)$/);
        if (inventoryItemMatch && (method === 'PATCH' || method === 'POST' || method === 'PUT')) {
          // Explicit permission check: counter_staff and admin roles have stock edit access
          if (staff.role !== 'counter_staff' && staff.role !== 'admin') {
            return sendJson(res, 403, { success: false, error: 'Forbidden: Insufficient permissions to update stock' });
          }

          const itemId = parseInt(inventoryItemMatch[1], 10);
          if (isNaN(itemId)) {
            return sendJson(res, 400, { success: false, error: 'Invalid item ID' });
          }

          const body = await parseJsonBody(req);
          if (body.stock === undefined && body.is_available === undefined) {
            return sendJson(res, 400, { success: false, error: 'stock or is_available parameter is required' });
          }

          if (body.stock !== undefined && (isNaN(parseInt(body.stock, 10)) || !isFinite(Number(body.stock)))) {
            return sendJson(res, 400, { success: false, error: 'Stock must be a valid number' });
          }

          try {
            const targetStock = body.stock !== undefined ? Math.max(0, parseInt(body.stock, 10)) : null;
            const updatedItem = db.updateItemStock(itemId, {
              stock: targetStock,
              is_available: body.is_available !== undefined ? body.is_available : null,
              reason: body.reason || 'STAFF_MANUAL_ADJUST',
              staffUsername: staff.username
            });

            const updatedInventory = db.getMenuItems();
            broadcast('inventory:update', {
              updatedItemId: itemId,
              item: updatedItem,
              items: updatedInventory
            });

            return sendJson(res, 200, {
              success: true,
              message: `Stock updated for ${updatedItem.name} to ${updatedItem.stock} portions.`,
              data: updatedItem
            });
          } catch (stockErr) {
            return sendJson(res, stockErr.status || 400, {
              success: false,
              error: stockErr.message || 'Failed to update stock'
            });
          }
        }

        // GET /api/staff/logs - Inventory & order audit logs
        if (pathname === '/api/staff/logs' && method === 'GET') {
          const limit = parseInt(parsedUrl.searchParams.get('limit') || '50', 10);
          const logs = db.getInventoryLogs(limit);
          return sendJson(res, 200, { data: logs });
        }

        // GET /api/staff/reports/profit - Profit and loss dashboard calculations (daily & monthly)
        if (pathname === '/api/staff/reports/profit' && method === 'GET') {
          const date = parsedUrl.searchParams.get('date'); // YYYY-MM-DD
          const month = parsedUrl.searchParams.get('month'); // YYYY-MM
          const report = db.getProfitReports({ date, month });
          return sendJson(res, 200, { data: report });
        }

        // POST /api/staff/expenses - Record a staff expense
        if (pathname === '/api/staff/expenses' && method === 'POST') {
          const body = await parseJsonBody(req);
          const expense = db.recordExpense({
            ...body,
            created_by: staff.username
          });
          return sendJson(res, 201, {
            success: true,
            data: expense
          });
        }

        // GET /api/staff/expenses - List expenses
        if (pathname === '/api/staff/expenses' && method === 'GET') {
          const date = parsedUrl.searchParams.get('date');
          const month = parsedUrl.searchParams.get('month');
          const expenses = db.getExpenses({ date, month });
          return sendJson(res, 200, { data: expenses });
        }
      }

      // If URL starts with /api/ but didn't match, return 404 JSON
      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'API endpoint not found' });
      }

      // Otherwise serve static files from public/
      return serveStatic(req, res, pathname);

    } catch (serverErr) {
      console.error('Server error handling request:', serverErr);
      return sendJson(res, serverErr.status || 500, {
        error: serverErr.message || 'Internal Server Error'
      });
    }
  });

  return {
    server,
    db,
    broadcast,
    close: () => {
      clearInterval(heartbeatInterval);
      for (const client of sseClients) {
        try { client.end(); } catch (e) {}
      }
      sseClients.clear();
      server.close();
      db.close();
    }
  };
}

if (require.main === module) {
  const app = createServer();
  app.server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`\n[Startup Error] Port ${PORT} is already in use.`);
      console.error(`Another instance of the server is already running at http://localhost:${PORT}`);
      console.error(`Close the other terminal/process or set a different PORT in .env, then try again.\n`);
      app.close();
      process.exit(1);
    }
    throw err;
  });
  app.server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`  South Indian Menu - Online Ordering & Management`);
    console.log(`  Location: Kinathukadavu, Coimbatore | Phone: +91 9003884444`);
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log(`  Customer Ordering: http://localhost:${PORT}`);
    console.log(`  Counter Dashboard: http://localhost:${PORT}/#counter`);
    console.log(`  Staff User: sigma / 123123123`);
    console.log(`  Counter Staff: staff / counter123`);
    const otpMode = (process.env.SMS_PROVIDER || 'DEVELOPMENT').toUpperCase() === 'FAST2SMS' && process.env.SMS_DEV_MODE !== 'true'
      ? 'LIVE (Fast2SMS)'
      : 'DEVELOPMENT (Codes print to this terminal, 0 cost)';
    console.log(`  OTP System: ${otpMode}`);
    console.log(`=======================================================`);
  });
}

module.exports = { createServer, getKitchenStatus };
