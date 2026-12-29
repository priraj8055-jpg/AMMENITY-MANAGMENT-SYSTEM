// db.js - SQLite Database setup and transactional repository using Node.js built-in node:sqlite
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { hashPassword } = require('./auth');

class FoodCenterDB {
  constructor(dbPath = null) {
    const resolvedPath = dbPath || process.env.DB_PATH || null;
    if (!resolvedPath) {
      const dataDir = path.join(__dirname, 'data');
      let targetDir = dataDir;
      try {
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
        fs.accessSync(dataDir, fs.constants.W_OK);
      } catch (dirErr) {
        // Fallback to OS temp directory if project directory is read-only (e.g., serverless host)
        targetDir = path.join(os.tmpdir(), 'food-center-ordering');
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
      }
      this.dbPath = path.join(targetDir, 'food_center.db');
    } else {
      this.dbPath = resolvedPath;
    }
    this.db = new DatabaseSync(this.dbPath);
    this.initSchema();
    this.seedData();
  }

  initSchema() {
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;

      CREATE TABLE IF NOT EXISTS food_center_info (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        tagline TEXT,
        description TEXT,
        opening_hours TEXT,
        phone TEXT,
        email TEXT,
        address TEXT,
        pickup_instructions TEXT
      );

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        display_order INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS menu_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL REFERENCES categories(id),
        name TEXT NOT NULL,
        description TEXT,
        price REAL,
        expenditure REAL DEFAULT 0,
        profit REAL DEFAULT 0,
        image_url TEXT,
        dietary_tags TEXT DEFAULT '',
        stock INTEGER NOT NULL DEFAULT 0,
        is_available INTEGER NOT NULL DEFAULT 1,
        slots TEXT DEFAULT '["breakfast"]',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT UNIQUE NOT NULL,
        internal_order_id TEXT UNIQUE NOT NULL,
        order_date TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        customer_address TEXT DEFAULT '',
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'NEW',
        payment_status TEXT NOT NULL DEFAULT 'PENDING',
        subtotal REAL NOT NULL,
        total REAL NOT NULL,
        stock_deducted INTEGER NOT NULL DEFAULT 1,
        cancellation_reason TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES menu_items(id),
        item_name TEXT NOT NULL,
        unit_price REAL NOT NULL,
        expenditure REAL DEFAULT 0,
        profit REAL DEFAULT 0,
        quantity INTEGER NOT NULL,
        subtotal REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount REAL NOT NULL,
        category TEXT NOT NULL,
        note TEXT,
        expense_date TEXT NOT NULL,
        expense_time TEXT NOT NULL,
        created_by TEXT DEFAULT 'staff',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS inventory_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL REFERENCES menu_items(id),
        item_name TEXT NOT NULL,
        change_amount INTEGER NOT NULL,
        previous_stock INTEGER NOT NULL,
        new_stock INTEGER NOT NULL,
        reason TEXT NOT NULL,
        order_id INTEGER,
        order_number TEXT,
        staff_username TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS staff_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'counter_staff',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS phone_otps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        phone TEXT NOT NULL,
        otp_code TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        is_used INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_phone_otps_lookup ON phone_otps(phone, is_used);
    `);

    // Migration: Ensure new columns exist in menu_items and order_items if table already existed
    try {
      const otpCols = this.db.prepare('PRAGMA table_info(phone_otps)').all().map(c => c.name);
      if (!otpCols.includes('attempts')) {
        this.db.exec('ALTER TABLE phone_otps ADD COLUMN attempts INTEGER DEFAULT 0');
      }
      const menuCols = this.db.prepare('PRAGMA table_info(menu_items)').all().map(c => c.name);
      if (!menuCols.includes('expenditure')) {
        this.db.exec('ALTER TABLE menu_items ADD COLUMN expenditure REAL DEFAULT 0');
      }
      if (!menuCols.includes('profit')) {
        this.db.exec('ALTER TABLE menu_items ADD COLUMN profit REAL DEFAULT 0');
      }
      if (!menuCols.includes('slots')) {
        this.db.exec("ALTER TABLE menu_items ADD COLUMN slots TEXT DEFAULT '[\"breakfast\"]'");
      }

      const orderItemCols = this.db.prepare('PRAGMA table_info(order_items)').all().map(c => c.name);
      if (!orderItemCols.includes('expenditure')) {
        this.db.exec('ALTER TABLE order_items ADD COLUMN expenditure REAL DEFAULT 0');
      }
      if (!orderItemCols.includes('profit')) {
        this.db.exec('ALTER TABLE order_items ADD COLUMN profit REAL DEFAULT 0');
      }

        const orderCols = this.db.prepare('PRAGMA table_info(orders)').all().map(c => c.name);
        if (!orderCols.includes('customer_address')) {
          this.db.exec("ALTER TABLE orders ADD COLUMN customer_address TEXT DEFAULT ''");
        }
        if (!orderCols.includes('payment_status')) {
          this.db.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT DEFAULT 'PENDING'");
        }
        if (!orderCols.includes('internal_order_id')) {
          this.db.exec("ALTER TABLE orders ADD COLUMN internal_order_id TEXT DEFAULT ''");
        }
        if (!orderCols.includes('order_date')) {
          this.db.exec("ALTER TABLE orders ADD COLUMN order_date TEXT DEFAULT ''");
        }
    } catch (migErr) {
      console.warn('Migration warning:', migErr.message);
    }
  }

  seedData() {
    // 1. Food center details: South Indian Menu, Kinathukadavu, Coimbatore
    const currentInfo = this.db.prepare('SELECT * FROM food_center_info WHERE id = 1').get();
    
    if (!currentInfo) {
      this.db.prepare(`
        INSERT INTO food_center_info (id, name, tagline, description, opening_hours, phone, email, address, pickup_instructions)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'Sri Eshwar College, Coimbatore • Amenity Center',
        'Authentic South Indian Tiffin & Traditional Delights – Prepared Fresh To Order',
        'Welcome to Amenity Center at Sri Eshwar College, Coimbatore! Savor traditional steamed idlis, crispy dosas, biriyani, noodles, and authentic filter coffee.',
        'Monday – Sunday: 8:00 AM – 9:00 PM (Daily)',
        '+91 9003884444',
        'orders@southindianmenu.com',
        'Sri Eshwar College, Coimbatore',
        'Please wait for your order status to change to "Completed", then proceed to Counter #1 with your Order Number to collect.'
      );
    } else {
      this.db.prepare(`
        UPDATE food_center_info
        SET name = ?, tagline = ?, description = ?, opening_hours = ?, phone = ?, email = ?, address = ?, pickup_instructions = ?
        WHERE id = 1
      `).run(
        'Sri Eshwar College, Coimbatore • Amenity Center',
        'Authentic South Indian Tiffin & Traditional Delights – Prepared Fresh To Order',
        'Welcome to Amenity Center at Sri Eshwar College, Coimbatore! Savor traditional steamed idlis, crispy dosas, biriyani, noodles, and authentic filter coffee.',
        'Monday – Sunday: 8:00 AM – 9:00 PM (Daily)',
        '+91 9003884444',
        'orders@southindianmenu.com',
        'Sri Eshwar College, Coimbatore',
        'Please wait for your order status to change to "Completed", then proceed to Counter #1 with your Order Number to collect.'
      );
    }

    // 2. Staff accounts: Keep existing accounts AND add demo staff account (sigma / 123123123)
    const staffCheck = this.db.prepare('SELECT COUNT(*) as count FROM staff_users').get();
    if (staffCheck.count === 0) {
      const staffPass = hashPassword('counter123');
      const adminPass = hashPassword('admin123');
      this.db.prepare(`
        INSERT INTO staff_users (username, password_hash, display_name, role)
        VALUES (?, ?, ?, ?), (?, ?, ?, ?)
      `).run(
        'staff', staffPass, 'Counter Staff Alice', 'counter_staff',
        'admin', adminPass, 'Supervisor Bob', 'admin'
      );
    }

    // Ensure demo account 'sigma' exists
    const sigmaUser = this.db.prepare('SELECT id FROM staff_users WHERE username = ?').get('sigma');
    if (!sigmaUser) {
      const sigmaPass = hashPassword('123123123');
      this.db.prepare(`
        INSERT INTO staff_users (username, password_hash, display_name, role)
        VALUES (?, ?, ?, ?)
      `).run('sigma', sigmaPass, 'Staff (sigma)', 'admin');
    }

    // 3. Four Meal-time Categories (Breakfast, Afternoon, Snacks, Dinner)
    const categoriesCheck = this.db.prepare('SELECT slug FROM categories').all();
    const existingSlugs = new Set(categoriesCheck.map(c => c.slug));
    const hasAllFourSlots = existingSlugs.has('breakfast') && existingSlugs.has('afternoon') &&
                            existingSlugs.has('snacks') && existingSlugs.has('dinner');

    if (!hasAllFourSlots) {
      // Re-initialize categories to the four required meal slots
      this.db.exec(`
        DELETE FROM categories;
      `);
      const insCat = this.db.prepare('INSERT INTO categories (slug, name, display_order) VALUES (?, ?, ?)');
      insCat.run('breakfast', 'Breakfast', 1);
      insCat.run('afternoon', 'Afternoon', 2);
      insCat.run('snacks', 'Snacks', 3);
      insCat.run('dinner', 'Dinner', 4);
    }

    const catRows = this.db.prepare('SELECT id, slug FROM categories').all();
    const catMap = {};
    for (const c of catRows) catMap[c.slug] = c.id;

    // Check if South Indian items need to be seeded or refreshed
    const plainIdli = this.db.prepare("SELECT * FROM menu_items WHERE name = 'Plain Idli'").get();
    const chickenBiriyani = this.db.prepare("SELECT * FROM menu_items WHERE name = 'Chicken Biriyani'").get();

    if (!plainIdli || !chickenBiriyani) {
      // Clear old items and seed canonical 18 items
      this.db.exec(`
        DELETE FROM order_items;
        DELETE FROM orders;
        DELETE FROM inventory_logs;
        DELETE FROM menu_items;
      `);

      const canonicalItems = [
        {
          name: 'Plain Idli',
          categorySlug: 'breakfast',
          slots: ['breakfast', 'dinner'],
          description: 'Two pieces of soft, steaming fluffy steamed rice cakes made from fermented rice and urad dal batter. Served with drumstick sambar and fresh coconut chutney.',
          price: 40,
          expenditure: 20,
          profit: 20,
          stock: 35,
          dietary: 'Vegetarian, South Indian Classic',
          image: '/assets/plainidli.avif'
        },
        {
          name: 'Plain Dosa',
          categorySlug: 'breakfast',
          slots: ['breakfast', 'dinner'],
          description: 'Golden crispy crepe prepared from naturally fermented rice and lentil batter. Served with hot lentil sambar and freshly ground chutneys.',
          price: 60,
          expenditure: 30,
          profit: 30,
          stock: 35,
          dietary: 'Vegetarian, South Indian Classic',
          image: '/assets/plaindosa.jpg'
        },
        {
          name: 'Filter Coffee',
          categorySlug: 'breakfast',
          slots: ['breakfast', 'snacks'],
          description: 'Traditional South Indian filter coffee brewed with freshly roasted chicory blend and frothy hot boiled milk.',
          price: 30,
          expenditure: 12,
          profit: 18,
          stock: 50,
          dietary: 'Vegetarian, Hot Beverage',
          image: '/assets/filter coffee.jpg'
        },
        {
          name: 'Pongal',
          categorySlug: 'breakfast',
          slots: ['breakfast'],
          description: 'Comforting, steaming hot ven pongal made with raw rice and yellow moong dal, seasoned with pure ghee, cumin, black pepper, ginger, and crunchy cashews.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Vegetarian, Traditional',
          image: '/assets/pongal.jpg'
        },
        {
          name: 'South Indian Meals',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Wholesome traditional thali featuring steamed rice, aromatic sambar, rasam, kootu, poriyal, papad, curd, and spicy pickle.',
          price: 130,
          expenditure: 75,
          profit: 55,
          stock: 30,
          dietary: 'Vegetarian, Thali Special',
          image: '/assets/meals.jpg'
        },
        {
          name: 'Curd Rice',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Cool, soothing soft rice mixed with fresh creamy curd, tempered with mustard seeds, green chillies, ginger, and curry leaves.',
          price: 65,
          expenditure: 30,
          profit: 35,
          stock: 25,
          dietary: 'Vegetarian, Soothing',
          image: '/assets/curd image.jpg'
        },
        {
          name: 'Chicken Rice',
          categorySlug: 'afternoon',
          slots: ['afternoon', 'dinner'],
          description: 'Aromatic spiced street-style rice wok-tossed with tender chicken pieces, eggs, and freshly ground seasonings.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Non-Vegetarian, Street Style',
          image: '/assets/street-style-chicken-rice-recipe-1-3.webp'
        },
        {
          name: 'Veg Rice',
          categorySlug: 'afternoon',
          slots: ['afternoon', 'dinner'],
          description: 'Fragrant Basmati rice stir-fried with crisp garden vegetables, spring onions, and delicate spices.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 30,
          dietary: 'Vegetarian, Wok Special',
          image: '/assets/veg-fried-rice.jpg'
        },
        {
          name: 'Chicken Noodles',
          categorySlug: 'afternoon',
          slots: ['afternoon', 'dinner'],
          description: 'Wok-tossed noodles sautéed with seasoned chicken shreds, crunchy cabbage, carrots, and savory sauces.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Non-Vegetarian, Wok Special',
          image: '/assets/chicken noodles.avif'
        },
        {
          name: 'Veg Noodles',
          categorySlug: 'afternoon',
          slots: ['afternoon', 'dinner'],
          description: 'Stir-fried noodles loaded with julienned vegetables, bell peppers, and authentic spices.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 30,
          dietary: 'Vegetarian, Wok Special',
          image: '/assets/vegetable-noodles.jpg'
        },
        {
          name: 'Chicken Biriyani',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Authentic South Indian dum biriyani cooked with aromatic seeraga samba rice, succulent chicken, caramelized onions, and traditional spices.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Non-Vegetarian, Biriyani Special',
          image: '/assets/Chicken-Biryani-.jpg'
        },
        {
          name: 'Kothu Parotta',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Flaky shredded parottas minced on a hot flat-top grill with spicy salna, onions, curry leaves, and rich spices.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 20,
          dietary: 'Street Food Classic',
          image: '/assets/kothu-parotta.jpg'
        },
        {
          name: 'Parotta Set',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Pair of flaky, golden layered South Indian parottas served with rich aromatic vegetable kurma / salna.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Vegetarian, Popular',
          image: '/assets/Parotta-Set.webp'
        },
        {
          name: 'Chappathi Set',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Two soft whole wheat rotis grilled on the tawa, served with flavorful mixed vegetable kurma and onion salad.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Vegetarian, Healthy',
          image: '/assets/chapathi set.jpg'
        },
        {
          name: 'Chicken 65',
          categorySlug: 'afternoon',
          slots: ['afternoon'],
          description: 'Crispy deep-fried chicken cubes marinated in ginger, garlic, red chili, yogurt, and aromatic curry leaves.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 20,
          dietary: 'Non-Vegetarian, Spicy Starter',
          image: '/assets/chicken 65.jpg'
        },
        {
          name: 'Masala Tea',
          categorySlug: 'snacks',
          slots: ['snacks'],
          description: 'Strong hot milk tea infused with freshly crushed cardamom, ginger, cloves, and cinnamon.',
          price: 25,
          expenditure: 10,
          profit: 15,
          stock: 45,
          dietary: 'Vegetarian, Hot Beverage',
          image: '/assets/masala tea.jpg'
        },
        {
          name: 'Fresh Goli Soda',
          categorySlug: 'snacks',
          slots: ['snacks'],
          description: 'Traditional South Indian marble soda pop served chilled with tangy lemon and spicy chat flavoring.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 30,
          dietary: 'Vegetarian, Refreshing',
          image: '/assets/fresh goli soda.webp'
        },
        {
          name: 'Rose Milk',
          categorySlug: 'snacks',
          slots: ['snacks'],
          description: 'Sweet chilled milk flavored with aromatic fragrant rose essence and chewy sabja seeds.',
          price: 45,
          expenditure: 20,
          profit: 25,
          stock: 30,
          dietary: 'Vegetarian, Chilled Beverage',
          image: '/assets/large-glass-strawberry-milkshake-with-colorful-straws_1150-28070.avif'
        },
        {
          name: 'Egg Puffs',
          categorySlug: 'snacks',
          slots: ['snacks'],
          description: 'Crispy, flaky golden puff pastry stuffed with hard-boiled spiced egg and caramelized onion masala.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 20,
          dietary: 'Egg, Bakery Classic',
          image: '/assets/egg pups.jpg'
        },
        {
          name: 'Veg Puffs',
          categorySlug: 'snacks',
          slots: ['snacks'],
          description: 'Golden flaky puff pastry baked with seasoned potatoes, carrots, green peas, and fragrant herbs.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 25,
          dietary: 'Vegetarian, Bakery Classic',
          image: '/assets/veg pups.jpg'
        },
        {
          name: 'Egg Rice',
          categorySlug: 'dinner',
          slots: ['dinner'],
          description: 'Street-style fried rice scrambled with farm eggs, onions, and spicy South Indian masala.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 20,
          dietary: 'Egg, Street Style',
          image: '/assets/egg-rice.jpg'
        },
        {
          name: 'Omelette',
          categorySlug: 'dinner',
          slots: ['dinner'],
          description: 'Fluffy double-egg tawa omelette spiced with chopped onions, green chilies, crushed black pepper, and fresh coriander leaves.',
          price: null,
          expenditure: 0,
          profit: 0,
          stock: 30,
          dietary: 'Egg, Hot Snack',
          image: '/assets/omlete.jpg'
        }
      ];

      const insItem = this.db.prepare(`
        INSERT INTO menu_items (category_id, name, description, price, expenditure, profit, image_url, dietary_tags, stock, is_available, slots)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `);
      const insLog = this.db.prepare(`
        INSERT INTO inventory_logs (item_id, item_name, change_amount, previous_stock, new_stock, reason, staff_username)
        VALUES (?, ?, ?, 0, ?, 'INITIAL_STOCK', 'system')
      `);

      for (const it of canonicalItems) {
        const catId = catMap[it.categorySlug] || 1;
        const slotsJson = JSON.stringify(it.slots || [it.categorySlug]);
        const res = insItem.run(
          catId,
          it.name,
          it.description,
          it.price,
          it.expenditure || 0,
          it.profit || 0,
          it.image,
          it.dietary,
          it.stock,
          slotsJson
        );
        insLog.run(res.lastInsertRowid, it.name, it.stock, it.stock);
      }
    }

    // Ensure Egg Rice uses its dedicated photo even in existing databases
    this.db.prepare(`
      UPDATE menu_items
      SET image_url = '/assets/egg-rice.jpg', updated_at = CURRENT_TIMESTAMP
      WHERE LOWER(name) = 'egg rice' AND (image_url IS NULL OR image_url = '' OR image_url = '/images/food-placeholder.svg')
    `).run();
  }

  getFoodCenterInfo() {
    return this.db.prepare('SELECT * FROM food_center_info WHERE id = 1').get();
  }

  updateFoodCenterInfo(info) {
    this.db.prepare(`
      UPDATE food_center_info
      SET name = ?, tagline = ?, description = ?, opening_hours = ?, phone = ?, email = ?, address = ?, pickup_instructions = ?
      WHERE id = 1
    `).run(
      info.name, info.tagline, info.description, info.opening_hours,
      info.phone, info.email, info.address, info.pickup_instructions
    );
    return this.getFoodCenterInfo();
  }

  getCategories() {
    return this.db.prepare('SELECT * FROM categories ORDER BY display_order ASC, id ASC').all();
  }

  _parseItemSlots(it) {
    if (!it) return it;
    let parsedSlots = [];
    try {
      parsedSlots = typeof it.slots === 'string' ? JSON.parse(it.slots) : (Array.isArray(it.slots) ? it.slots : []);
    } catch (e) {
      parsedSlots = [it.category_slug || 'breakfast'];
    }
    if (!Array.isArray(parsedSlots) || parsedSlots.length === 0) {
      parsedSlots = [it.category_slug || 'breakfast'];
    }
    return {
      ...it,
      slots: parsedSlots
    };
  }

  getMenuItems(slotOrCat = null) {
    let items = this.db.prepare(`
      SELECT m.*, c.name as category_name, c.slug as category_slug
      FROM menu_items m
      JOIN categories c ON m.category_id = c.id
      ORDER BY m.id ASC
    `).all().map(it => this._parseItemSlots(it));

    if (slotOrCat) {
      const target = String(slotOrCat).toLowerCase();
      items = items.filter(it => {
        if (target === 'all') return true;
        if (it.category_slug === target) return true;
        if (Array.isArray(it.slots) && it.slots.map(s => s.toLowerCase()).includes(target)) return true;
        if (String(it.category_id) === target) return true;
        return false;
      });
    }

    return items;
  }

  getMenuItemById(id) {
    const item = this.db.prepare(`
      SELECT m.*, c.name as category_name, c.slug as category_slug
      FROM menu_items m
      JOIN categories c ON m.category_id = c.id
      WHERE m.id = ?
    `).get(id);

    if (!item) return null;
    try {
      item.slots = typeof item.slots === 'string' ? JSON.parse(item.slots) : (item.slots || []);
    } catch (e) {
      item.slots = [item.category_slug];
    }
    return item;
  }

  addMenuItem({ name, description, price, expenditure, profit, image_url, dietary_tags, stock, category_id, slots }) {
    if (!name || !name.trim()) {
      const err = new Error('Dish name is required');
      err.status = 400;
      throw err;
    }

    const exp = expenditure !== undefined && expenditure !== null && expenditure !== '' ? parseFloat(expenditure) : 0;
    const prof = profit !== undefined && profit !== null && profit !== '' ? parseFloat(profit) : 0;
    let finalPrice = null;
    if (price !== undefined && price !== null && price !== '') {
      finalPrice = parseFloat(price);
    } else if (exp > 0 || prof > 0) {
      finalPrice = exp + prof;
    }

    const catId = category_id ? parseInt(category_id, 10) : 1;
    const initialStock = stock !== undefined ? Math.max(0, parseInt(stock, 10)) : 0;
    const slotsArr = Array.isArray(slots) ? slots : (slots ? [slots] : ['breakfast']);

    const res = this.db.prepare(`
      INSERT INTO menu_items (category_id, name, description, price, expenditure, profit, image_url, dietary_tags, stock, is_available, slots)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      catId,
      name.trim(),
      description ? description.trim() : '',
      finalPrice,
      exp,
      prof,
      image_url || '/images/food-placeholder.svg',
      dietary_tags || 'Special',
      initialStock,
      JSON.stringify(slotsArr)
    );

    const newId = res.lastInsertRowid;
    this.db.prepare(`
      INSERT INTO inventory_logs (item_id, item_name, change_amount, previous_stock, new_stock, reason, staff_username)
      VALUES (?, ?, ?, 0, ?, 'NEW_DISH_ADDED', 'staff')
    `).run(newId, name.trim(), initialStock, initialStock);

    return this.getMenuItemById(newId);
  }

  updateMenuItem(id, updates) {
    const item = this.getMenuItemById(id);
    if (!item) {
      const err = new Error('Dish not found');
      err.status = 404;
      throw err;
    }

    const name = updates.name !== undefined ? updates.name.trim() : item.name;
    const description = updates.description !== undefined ? updates.description : item.description;
    
    let expenditure = updates.expenditure !== undefined ? (updates.expenditure === null || updates.expenditure === '' ? 0 : parseFloat(updates.expenditure)) : item.expenditure;
    let profit = updates.profit !== undefined ? (updates.profit === null || updates.profit === '' ? 0 : parseFloat(updates.profit)) : item.profit;
    
    let price = item.price;
    if (updates.price !== undefined) {
      price = updates.price === null || updates.price === '' ? null : parseFloat(updates.price);
    } else if (updates.expenditure !== undefined || updates.profit !== undefined) {
      price = (parseFloat(expenditure) || 0) + (parseFloat(profit) || 0);
    }

    const image_url = updates.image_url !== undefined ? updates.image_url : item.image_url;
    const dietary_tags = updates.dietary_tags !== undefined ? updates.dietary_tags : item.dietary_tags;
    const category_id = updates.category_id !== undefined ? parseInt(updates.category_id, 10) : item.category_id;
    const is_available = updates.is_available !== undefined ? (updates.is_available ? 1 : 0) : item.is_available;
    const slots = updates.slots !== undefined ? (Array.isArray(updates.slots) ? updates.slots : [updates.slots]) : item.slots;

    this.db.prepare(`
      UPDATE menu_items
      SET name = ?, description = ?, price = ?, expenditure = ?, profit = ?,
          image_url = ?, dietary_tags = ?, category_id = ?, is_available = ?,
          slots = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      name,
      description,
      price,
      expenditure,
      profit,
      image_url,
      dietary_tags,
      category_id,
      is_available,
      JSON.stringify(slots),
      id
    );

    return this.getMenuItemById(id);
  }

  deleteMenuItem(id) {
    const item = this.getMenuItemById(id);
    if (!item) {
      const err = new Error('Dish not found');
      err.status = 404;
      throw err;
    }
    // Delete references in order_items or keep for integrity?
    // In SQLite, if foreign keys are on, deleting referenced item fails if order_items has it without cascade.
    // Let's set item stock to 0 and is_available to 0, or delete if not referenced.
    try {
      this.db.prepare('DELETE FROM inventory_logs WHERE item_id = ?').run(id);
      this.db.prepare('DELETE FROM order_items WHERE item_id = ?').run(id);
      this.db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
    } catch (e) {
      // If cannot delete due to constraint, soft delete
      this.db.prepare('UPDATE menu_items SET is_available = 0, stock = 0 WHERE id = ?').run(id);
    }
    return { success: true, deletedId: id };
  }

  // Generate 5-digit order number: Weekday code (2 digits) + Daily Sequence (3 digits: 001..999)
  // Internal order identifier generator (customer-facing reference numbers and 5-digit weekday numbers removed)
  generateOrderNumber(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const orderDate = `${year}-${month}-${day}`;

    // Internal unique order ID (never exposed to customers)
    const internalOrderId = `ORD-${orderDate}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    return { displayOrderNumber: internalOrderId, internalOrderId, orderDate };
  }

  // OTP MANAGEMENT: Store expiring, single-use OTPs in SQLite with attempt & resend limits
  createPhoneOtp(phone) {
    const cleanPhone = (phone || '').trim().replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      const err = new Error('Customer phone number must contain exactly 10 digits.');
      err.status = 400;
      throw err;
    }

    // Rate limiting: allow new OTP request after 15s cooldown
    const recent = this.db.prepare(`
      SELECT created_at FROM phone_otps
      WHERE phone = ? AND is_used = 0
      ORDER BY id DESC LIMIT 1
    `).get(cleanPhone);

    if (recent && recent.created_at) {
      const createdTime = new Date(recent.created_at + (recent.created_at.includes('Z') ? '' : 'Z')).getTime();
      const elapsed = Date.now() - createdTime;
      if (elapsed >= 0 && elapsed < 15000) {
        const waitSec = Math.ceil((15000 - elapsed) / 1000);
        const err = new Error(`Please wait ${waitSec}s before requesting a new OTP.`);
        err.status = 429;
        throw err;
      }
    }

    // Invalidate any older unused OTPs for this phone
    this.db.prepare('UPDATE phone_otps SET is_used = 1 WHERE phone = ? AND is_used = 0').run(cleanPhone);

    // Generate 6-digit random numeric OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    // 5 minutes expiry
    const expiresAt = Date.now() + 5 * 60 * 1000;

    this.db.prepare(`
      INSERT INTO phone_otps (phone, otp_code, expires_at, attempts, is_used)
      VALUES (?, ?, ?, 0, 0)
    `).run(cleanPhone, otpCode, expiresAt);

    return {
      phone: cleanPhone,
      otpCode,
      expiresAt,
      validMinutes: 5
    };
  }

  verifyPhoneOtp(phone, otpCode) {
    const cleanPhone = (phone || '').trim().replace(/\D/g, '');
    const cleanOtp = (otpCode || '').trim();

    if (cleanPhone.length !== 10) {
      const err = new Error('Invalid phone number. Customer phone number must be exactly 10 digits.');
      err.status = 400;
      throw err;
    }
    if (!cleanOtp) {
      const err = new Error('Please enter the OTP sent to your mobile number.');
      err.status = 400;
      throw err;
    }

    const record = this.db.prepare(`
      SELECT * FROM phone_otps
      WHERE phone = ? AND is_used = 0
      ORDER BY id DESC LIMIT 1
    `).get(cleanPhone);

    if (!record) {
      const err = new Error('No active OTP found for this phone number. Please tap "I have paid" to request a new OTP.');
      err.status = 400;
      throw err;
    }

    if (Date.now() > record.expires_at) {
      this.db.prepare('UPDATE phone_otps SET is_used = 1 WHERE id = ?').run(record.id);
      const err = new Error('The OTP has expired. Please request a new OTP.');
      err.status = 400;
      throw err;
    }

    const currentAttempts = (record.attempts || 0) + 1;

    if (record.otp_code !== cleanOtp) {
      if (currentAttempts >= 5) {
        this.db.prepare('UPDATE phone_otps SET is_used = 1, attempts = ? WHERE id = ?').run(currentAttempts, record.id);
        const err = new Error('Maximum verification attempts exceeded. Please request a new OTP.');
        err.status = 400;
        throw err;
      }
      this.db.prepare('UPDATE phone_otps SET attempts = ? WHERE id = ?').run(currentAttempts, record.id);
      const remaining = 5 - currentAttempts;
      const err = new Error(`Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`);
      err.status = 400;
      throw err;
    }

    // Mark single-use OTP as used immediately upon successful verification
    this.db.prepare('UPDATE phone_otps SET is_used = 1, attempts = ? WHERE id = ?').run(currentAttempts, record.id);
    return true;
  }

  // ATOMIC CHECKOUT & STOCK DEDUCTION
  placeOrder({ customer_name, customer_phone, customer_address = '', notes = '', items = [], payment_status = 'Customer confirmed payment' }) {
    if (!customer_name || !customer_name.trim()) {
      const err = new Error('Customer name is required');
      err.status = 400;
      throw err;
    }
    if (!customer_phone || !customer_phone.trim()) {
      const err = new Error('Customer phone number is required');
      err.status = 400;
      throw err;
    }

    // Phone validation: exactly 10 digits
    const cleanPhone = customer_phone.trim().replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      const err = new Error('Invalid phone number. Customer phone number must be exactly 10 digits.');
      err.status = 400;
      throw err;
    }

    if (!Array.isArray(items) || items.length === 0) {
      const err = new Error('Cart is empty. Please select at least one item.');
      err.status = 400;
      throw err;
    }

    const parsedItems = items.map(item => {
      const id = parseInt(item.id, 10);
      const qty = parseInt(item.quantity, 10);
      if (isNaN(id) || id <= 0 || isNaN(qty) || qty <= 0) {
        const err = new Error('Invalid item ID or quantity');
        err.status = 400;
        throw err;
      }
      return { id, quantity: qty };
    });

    this.db.exec('BEGIN IMMEDIATE');

    try {
      const stockErrors = [];
      const validatedItems = [];
      let calculatedSubtotal = 0;

      for (const requested of parsedItems) {
        const dbItem = this.db.prepare('SELECT * FROM menu_items WHERE id = ?').get(requested.id);
        if (!dbItem) {
          stockErrors.push({
            itemId: requested.id,
            name: `Item #${requested.id}`,
            message: 'Item not found in menu'
          });
          continue;
        }

        if (dbItem.price === null || dbItem.price === undefined) {
          stockErrors.push({
            itemId: dbItem.id,
            name: dbItem.name,
            message: `"${dbItem.name}" price is not set yet. Cannot add to cart.`
          });
          continue;
        }

        if (dbItem.is_available === 0 || dbItem.stock <= 0) {
          stockErrors.push({
            itemId: dbItem.id,
            name: dbItem.name,
            requested: requested.quantity,
            available: 0,
            message: `"${dbItem.name}" is currently sold out.`
          });
          continue;
        }

        if (dbItem.stock < requested.quantity) {
          stockErrors.push({
            itemId: dbItem.id,
            name: dbItem.name,
            requested: requested.quantity,
            available: dbItem.stock,
            message: `Only ${dbItem.stock} portion(s) of "${dbItem.name}" remaining (you requested ${requested.quantity}).`
          });
          continue;
        }

        const lineTotal = Math.round(dbItem.price * requested.quantity * 100) / 100;
        calculatedSubtotal += lineTotal;

        validatedItems.push({
          id: dbItem.id,
          name: dbItem.name,
          unitPrice: dbItem.price,
          expenditure: dbItem.expenditure || 0,
          profit: dbItem.profit || 0,
          quantity: requested.quantity,
          lineTotal,
          previousStock: dbItem.stock,
          newStock: dbItem.stock - requested.quantity
        });
      }

      if (stockErrors.length > 0) {
        this.db.exec('ROLLBACK');
        const err = new Error('Some items in your cart are no longer available in the requested quantities.');
        err.status = 409;
        err.code = 'INSUFFICIENT_STOCK';
        err.details = stockErrors;
        throw err;
      }

      calculatedSubtotal = Math.round(calculatedSubtotal * 100) / 100;
      const total = calculatedSubtotal;

      const { displayOrderNumber, internalOrderId, orderDate } = this.generateOrderNumber();

      const insertOrder = this.db.prepare(`
        INSERT INTO orders (order_number, internal_order_id, order_date, customer_name, customer_phone, customer_address, notes, status, payment_status, subtotal, total, stock_deducted)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'NEW', ?, ?, ?, 1)
      `);
      const orderRes = insertOrder.run(
        displayOrderNumber,
        internalOrderId,
        orderDate,
        customer_name.trim(),
        cleanPhone,
        customer_address ? customer_address.trim() : '',
        notes ? notes.trim() : '',
        payment_status || 'PAID',
        calculatedSubtotal,
        total
      );
      const orderId = orderRes.lastInsertRowid;

      const insertOrderItem = this.db.prepare(`
        INSERT INTO order_items (order_id, item_id, item_name, unit_price, expenditure, profit, quantity, subtotal)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const updateStock = this.db.prepare(`
        UPDATE menu_items
        SET stock = ?, is_available = CASE WHEN ? = 0 THEN 0 ELSE is_available END, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);

      const insertLog = this.db.prepare(`
        INSERT INTO inventory_logs (item_id, item_name, change_amount, previous_stock, new_stock, reason, order_id, order_number)
        VALUES (?, ?, ?, ?, ?, 'ORDER_PLACED', ?, ?)
      `);

      for (const item of validatedItems) {
        insertOrderItem.run(
          orderId,
          item.id,
          item.name,
          item.unitPrice,
          item.expenditure,
          item.profit,
          item.quantity,
          item.lineTotal
        );
        updateStock.run(item.newStock, item.newStock, item.id);
        insertLog.run(item.id, item.name, -item.quantity, item.previousStock, item.newStock, orderId, displayOrderNumber);
      }

      this.db.exec('COMMIT');

      return this.getOrderById(orderId);
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch (rollbackErr) {}
      throw err;
    }
  }

  getOrderById(orderId) {
    const order = this.db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    if (!order) return null;
    const items = this.db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').all(orderId);
    return { ...order, items };
  }

  getOrderByNumber(orderNumber) {
    const order = this.db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
    if (!order) return null;
    const items = this.db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').all(order.id);
    return { ...order, items };
  }

  listOrders({ status = null, search = '', limit = 100, offset = 0 } = {}) {
    let query = 'SELECT * FROM orders';
    const params = [];
    const conditions = [];

    if (status && status !== 'ALL') {
      conditions.push('status = ?');
      params.push(status);
    }

    if (search && search.trim()) {
      conditions.push('(order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
      const wild = `%${search.trim()}%`;
      params.push(wild, wild, wild);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const orders = this.db.prepare(query).all(...params);
    
    const getItems = this.db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
    return orders.map(order => ({
      ...order,
      items: getItems.all(order.id)
    }));
  }

  updateOrderStatus(orderId, newStatus, staffUsername = 'staff', cancellationReason = '', paymentStatus = null) {
    const validStatuses = ['NEW', 'ACCEPTED', 'COMPLETED', 'PAID', 'CANCELLED'];
    if (!validStatuses.includes(newStatus)) {
      const err = new Error(`Invalid status: ${newStatus}`);
      err.status = 400;
      throw err;
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const order = this.db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      if (!order) {
        this.db.exec('ROLLBACK');
        const err = new Error('Order not found');
        err.status = 404;
        throw err;
      }

      let stockRestored = false;
      if (newStatus === 'CANCELLED' && order.stock_deducted === 1 && order.status !== 'CANCELLED') {
        const orderItems = this.db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
        
        const updateStock = this.db.prepare(`
          UPDATE menu_items
          SET stock = stock + ?, is_available = 1, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `);
        const getStock = this.db.prepare('SELECT stock FROM menu_items WHERE id = ?');
        const insertLog = this.db.prepare(`
          INSERT INTO inventory_logs (item_id, item_name, change_amount, previous_stock, new_stock, reason, order_id, order_number, staff_username)
          VALUES (?, ?, ?, ?, ?, 'ORDER_CANCELLED_RESTOCK', ?, ?, ?)
        `);

        for (const it of orderItems) {
          const currentItem = getStock.get(it.item_id);
          const prev = currentItem ? currentItem.stock : 0;
          const next = prev + it.quantity;

          updateStock.run(it.quantity, it.item_id);
          insertLog.run(it.item_id, it.item_name, it.quantity, prev, next, order.id, order.order_number, staffUsername);
        }

        this.db.prepare(`
          UPDATE orders
          SET status = 'CANCELLED', stock_deducted = 0, cancellation_reason = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(cancellationReason || 'Cancelled by counter staff', orderId);

        stockRestored = true;
      } else {
        let finalStatus = newStatus;
        let finalPaymentStatus = paymentStatus !== null ? paymentStatus : order.payment_status;

        // If action is PAID or COMPLETED, we can also set payment_status
        if (newStatus === 'PAID') {
          finalPaymentStatus = 'PAID';
          // Preserve ACCEPTED or COMPLETED as main flow status, or keep PAID
          finalStatus = order.status === 'NEW' ? 'ACCEPTED' : order.status;
        }

        this.db.prepare(`
          UPDATE orders
          SET status = ?, payment_status = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(finalStatus, finalPaymentStatus, orderId);
      }

      this.db.exec('COMMIT');
      return { order: this.getOrderById(orderId), stockRestored };
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch (e) {}
      throw err;
    }
  }

  // CUSTOMER ORDER EDITING: Allowed ONLY when order is still in 'NEW' status (not yet accepted by staff)
  editCustomerOrder(orderIdentifier, { items = [], notes = null }) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      let order = this.getOrderByNumber(orderIdentifier);
      if (!order && /^\d+$/.test(orderIdentifier)) {
        order = this.getOrderById(parseInt(orderIdentifier, 10));
      }

      if (!order) {
        this.db.exec('ROLLBACK');
        const err = new Error('Order not found');
        err.status = 404;
        throw err;
      }

      // Check if counter staff already accepted the order
      if (order.status !== 'NEW') {
        this.db.exec('ROLLBACK');
        const err = new Error('Order can no longer be edited because counter staff has already accepted it.');
        err.status = 403;
        throw err;
      }

      if (!Array.isArray(items) || items.length === 0) {
        this.db.exec('ROLLBACK');
        const err = new Error('Cart cannot be empty. Please keep at least one item.');
        err.status = 400;
        throw err;
      }

      // 1. Restore previous reserved stock portions
      const oldItems = this.db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
      const restoreStock = this.db.prepare('UPDATE menu_items SET stock = stock + ?, is_available = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
      for (const oldIt of oldItems) {
        restoreStock.run(oldIt.quantity, oldIt.item_id);
      }

      // 2. Validate and reserve newly requested items with fresh prices
      let calculatedSubtotal = 0;
      const stockErrors = [];
      const validatedItems = [];

      for (const reqItem of items) {
        const menuItem = this.db.prepare('SELECT * FROM menu_items WHERE id = ?').get(reqItem.id);
        if (!menuItem) {
          stockErrors.push({ itemId: reqItem.id, message: `Menu item #${reqItem.id} not found.` });
          continue;
        }

        if (menuItem.price === null || menuItem.price === undefined) {
          stockErrors.push({ itemId: menuItem.id, name: menuItem.name, message: `Price is not set for "${menuItem.name}".` });
          continue;
        }

        const qty = parseInt(reqItem.quantity, 10);
        if (isNaN(qty) || qty <= 0) continue;

        if (menuItem.stock < qty || menuItem.is_available === 0) {
          stockErrors.push({
            itemId: menuItem.id,
            name: menuItem.name,
            requested: qty,
            available: menuItem.stock,
            message: `"${menuItem.name}" only has ${menuItem.stock} portions available.`
          });
          continue;
        }

        const lineTotal = Math.round(menuItem.price * qty * 100) / 100;
        calculatedSubtotal += lineTotal;
        validatedItems.push({
          id: menuItem.id,
          name: menuItem.name,
          unitPrice: menuItem.price,
          expenditure: menuItem.expenditure || 0,
          profit: menuItem.profit || 0,
          quantity: qty,
          lineTotal,
          previousStock: menuItem.stock,
          newStock: menuItem.stock - qty
        });
      }

      if (stockErrors.length > 0 || validatedItems.length === 0) {
        this.db.exec('ROLLBACK');
        const err = new Error('Some updated items in your cart are no longer available in the requested quantities.');
        err.status = 409;
        err.code = 'INSUFFICIENT_STOCK';
        err.details = stockErrors;
        throw err;
      }

      calculatedSubtotal = Math.round(calculatedSubtotal * 100) / 100;
      const newTotal = calculatedSubtotal;
      const priceDifference = Math.round((newTotal - order.total) * 100) / 100;

      // 3. Remove old order items and insert new ones
      this.db.prepare('DELETE FROM order_items WHERE order_id = ?').run(order.id);

      const insertOrderItem = this.db.prepare(`
        INSERT INTO order_items (order_id, item_id, item_name, unit_price, expenditure, profit, quantity, subtotal)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const deductStock = this.db.prepare('UPDATE menu_items SET stock = ?, is_available = CASE WHEN ? = 0 THEN 0 ELSE is_available END, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
      const insertLog = this.db.prepare('INSERT INTO inventory_logs (item_id, item_name, change_amount, previous_stock, new_stock, reason, order_id, order_number) VALUES (?, ?, ?, ?, ?, \'ORDER_EDITED\', ?, ?)');

      for (const vIt of validatedItems) {
        insertOrderItem.run(order.id, vIt.id, vIt.name, vIt.unitPrice, vIt.expenditure, vIt.profit, vIt.quantity, vIt.lineTotal);
        deductStock.run(vIt.newStock, vIt.newStock, vIt.id);
        insertLog.run(vIt.id, vIt.name, -vIt.quantity, vIt.previousStock, vIt.newStock, order.id, order.order_number);
      }

      // 4. Update order record with new subtotal, total, and updated notes
      const finalNotes = notes !== null ? notes.trim() : order.notes;
      this.db.prepare(`
        UPDATE orders
        SET subtotal = ?, total = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(calculatedSubtotal, newTotal, finalNotes, order.id);

      this.db.exec('COMMIT');

      const updatedOrder = this.getOrderById(order.id);
      return {
        order: updatedOrder,
        previousTotal: order.total,
        newTotal,
        priceDifference,
        reconciliation: priceDifference > 0
          ? `Additional ₹${priceDifference} to be settled at Counter #1 or UPI.`
          : (priceDifference < 0 ? `₹${Math.abs(priceDifference)} refund to be returned at Counter #1.` : 'Total remains the same.')
      };
    } catch (err) {
      try { this.db.exec('ROLLBACK'); } catch (e) {}
      throw err;
    }
  }

  updateItemStock(itemId, { stock = null, is_available = null, reason = 'STAFF_MANUAL_ADJUST', staffUsername = 'staff' }) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const item = this.db.prepare('SELECT * FROM menu_items WHERE id = ?').get(itemId);
      if (!item) {
        this.db.exec('ROLLBACK');
        const err = new Error('Menu item not found');
        err.status = 404;
        throw err;
      }

      const prevStock = item.stock;
      const targetStock = stock !== null ? Math.max(0, parseInt(stock, 10)) : prevStock;
      const targetAvailable = is_available !== null ? (is_available ? 1 : 0) : (targetStock > 0 ? item.is_available : 0);
      const changeAmount = targetStock - prevStock;

      this.db.prepare(`
        UPDATE menu_items
        SET stock = ?, is_available = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(targetStock, targetAvailable, itemId);

      if (changeAmount !== 0 || reason !== 'STAFF_MANUAL_ADJUST') {
        this.db.prepare(`
          INSERT INTO inventory_logs (item_id, item_name, change_amount, previous_stock, new_stock, reason, staff_username)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(itemId, item.name, changeAmount, prevStock, targetStock, reason, staffUsername);
      }

      this.db.exec('COMMIT');
      return this.getMenuItemById(itemId);
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch (e) {}
      throw err;
    }
  }

  getInventoryStatus() {
    const items = this.db.prepare(`
      SELECT m.*, c.name as category_name, c.slug as category_slug
      FROM menu_items m
      JOIN categories c ON m.category_id = c.id
      ORDER BY m.stock ASC, m.id ASC
    `).all().map(it => this._parseItemSlots(it));

    const lowStock = items.filter(it => it.stock > 0 && it.stock < 10);
    const outOfStock = items.filter(it => it.stock === 0 || it.is_available === 0);

    return {
      totalItems: items.length,
      lowStockThreshold: 10,
      lowStockCount: lowStock.length,
      outOfStockCount: outOfStock.length,
      lowStockItems: lowStock,
      items
    };
  }

  getInventoryLogs(limit = 50) {
    return this.db.prepare(`
      SELECT * FROM inventory_logs
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `).all(limit);
  }

  // EXPENSES REPOSITORY
  recordExpense({ amount, category, note = '', expense_date = null, expense_time = null, created_by = 'staff' }) {
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      const err = new Error('Valid expense amount is required');
      err.status = 400;
      throw err;
    }

    const now = new Date();
    // Use Asia/Kolkata date and time
    const istDate = expense_date || now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
    const istTime = expense_time || now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });

    const res = this.db.prepare(`
      INSERT INTO expenses (amount, category, note, expense_date, expense_time, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(parseFloat(amount), category || 'General', note || '', istDate, istTime, created_by);

    return this.db.prepare('SELECT * FROM expenses WHERE id = ?').get(res.lastInsertRowid);
  }

  getExpenses({ date = null, month = null } = {}) {
    if (date) {
      return this.db.prepare('SELECT * FROM expenses WHERE expense_date = ? ORDER BY id DESC').all(date);
    }
    if (month) {
      // month formatted as 'YYYY-MM'
      return this.db.prepare('SELECT * FROM expenses WHERE expense_date LIKE ? ORDER BY id DESC').all(`${month}%`);
    }
    return this.db.prepare('SELECT * FROM expenses ORDER BY id DESC LIMIT 100').all();
  }

  // PROFIT & LOSS CALCULATIONS
  // Logic: Completed orders only!
  // Item Revenue = Quantity Sold * Menu Total Price
  // Item Expenditure = Quantity Sold * Menu Expenditure
  // Item Profit = Quantity Sold * Menu Profit
  getProfitReports({ date = null, month = null } = {}) {
    // Determine target date and month if not provided
    const now = new Date();
    const todayStr = date || now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const targetMonth = month || todayStr.substring(0, 7);

    // Fetch all completed orders
    const allCompletedOrders = this.db.prepare(`
      SELECT * FROM orders
      WHERE status = 'COMPLETED'
      ORDER BY created_at DESC
    `).all();

    const getItems = this.db.prepare('SELECT * FROM order_items WHERE order_id = ?');

    // Attach items and compute local IST date string
    const enrichedOrders = allCompletedOrders.map(ord => {
      const items = getItems.all(ord.id);
      const istDate = new Date(ord.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const istTime = new Date(ord.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true });

      let orderRevenue = 0;
      let orderExpenditure = 0;
      let orderProfit = 0;

      for (const it of items) {
        const itemRev = it.quantity * it.unit_price;
        const itemExp = it.quantity * (it.expenditure || 0);
        const itemProf = it.quantity * (it.profit || 0);

        orderRevenue += itemRev;
        orderExpenditure += itemExp;
        orderProfit += itemProf;
      }

      return {
        ...ord,
        istDate,
        istTime,
        items,
        orderRevenue,
        orderExpenditure,
        orderProfit
      };
    });

    // 1. Daily Calculation for selected todayStr
    const dailyOrders = enrichedOrders.filter(o => o.istDate === todayStr);
    const dailyExpenses = this.getExpenses({ date: todayStr });
    const totalDailyExpenseLogged = dailyExpenses.reduce((sum, e) => sum + e.amount, 0);

    let dailyRevenue = 0;
    let dailyMenuExpenditure = 0;
    let dailyItemProfit = 0;

    for (const o of dailyOrders) {
      dailyRevenue += o.orderRevenue;
      dailyMenuExpenditure += o.orderExpenditure;
      dailyItemProfit += o.orderProfit;
    }

    // Profit can be viewed from menu item profit sum, or revenue - recorded expenses
    const dailyEstimateProfit = Math.round((dailyRevenue - totalDailyExpenseLogged) * 100) / 100;

    // 2. Monthly Calculation for targetMonth
    const monthlyOrders = enrichedOrders.filter(o => o.istDate.startsWith(targetMonth));
    const monthlyExpenses = this.getExpenses({ month: targetMonth });
    const totalMonthlyExpenseLogged = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);

    let monthlyRevenue = 0;
    let monthlyMenuExpenditure = 0;
    let monthlyItemProfit = 0;

    for (const o of monthlyOrders) {
      monthlyRevenue += o.orderRevenue;
      monthlyMenuExpenditure += o.orderExpenditure;
      monthlyItemProfit += o.orderProfit;
    }

    const monthlyEstimateProfit = Math.round((monthlyRevenue - totalMonthlyExpenseLogged) * 100) / 100;

    return {
      selectedDate: todayStr,
      selectedMonth: targetMonth,
      daily: {
        date: todayStr,
        orderCount: dailyOrders.length,
        totalRevenue: Math.round(dailyRevenue * 100) / 100,
        totalMenuExpenditure: Math.round(dailyMenuExpenditure * 100) / 100,
        totalItemProfit: Math.round(dailyItemProfit * 100) / 100,
        recordedExpenses: Math.round(totalDailyExpenseLogged * 100) / 100,
        totalProfit: Math.round(dailyItemProfit * 100) / 100,
        netEstimateProfit: dailyEstimateProfit,
        orders: dailyOrders,
        expenses: dailyExpenses
      },
      monthly: {
        month: targetMonth,
        orderCount: monthlyOrders.length,
        totalRevenue: Math.round(monthlyRevenue * 100) / 100,
        totalMenuExpenditure: Math.round(monthlyMenuExpenditure * 100) / 100,
        totalItemProfit: Math.round(monthlyItemProfit * 100) / 100,
        recordedExpenses: Math.round(totalMonthlyExpenseLogged * 100) / 100,
        totalProfit: Math.round(monthlyItemProfit * 100) / 100,
        netEstimateProfit: monthlyEstimateProfit,
        expensesCount: monthlyExpenses.length
      }
    };
  }

  findStaffByUsername(username) {
    return this.db.prepare('SELECT * FROM staff_users WHERE username = ?').get(username);
  }

  authenticateStaff(username, password) {
    const user = this.findStaffByUsername(username);
    if (!user) return null;
    const { verifyPassword } = require('./auth');
    if (!verifyPassword(password, user.password_hash)) {
      return null;
    }
    return {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      role: user.role
    };
  }

  close() {
    this.db.close();
  }
}

module.exports = FoodCenterDB;