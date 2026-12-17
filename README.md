# South Indian Menu — Online Ordering & Counter Dashboard System

A complete, responsive online ordering and real-time counter management system for **South Indian Menu**, located in **Kinathukadavu, Coimbatore**. Customers can browse authentic South Indian tiffins, variety rice, and beverages, check live stock availability, and place orders with real-time pickup status tracking. Counter staff can manage incoming orders in real time, transition preparation statuses, receive audio chime alerts, and adjust inventory with atomic concurrency protection and automatic restocking on cancellation.

---

## 📍 Store Information
- **Restaurant Name**: South Indian Menu
- **Hotline Phone**: `+91 9003884444`
- **Location / Address**: Kinathukadavu, Coimbatore
- **Operating Hours**: Monday – Sunday: 7:00 AM – 10:30 PM (Daily)
- **Currency**: Indian Rupees (`₹` / INR)
- **Payment Method**: Pay cash, UPI (GPay / PhonePe / Paytm), or card at Counter #1 upon pickup

---

## 🍛 Menu Categories & Dishes (30 Items Total)

### 1. ⚪ Idli
- **Plain Idli** — ₹40 *(2 pcs steamed rice cakes with drumstick sambar & coconut chutney)*
- **Button Idli** — ₹50 *(14 mini idlis immersed in hot shallot sambar with pure ghee)*
- **Rava Idli** — ₹60 *(Steamed semolina cakes tempered with cashews, ginger & curry leaves)*
- **Kanchipuram Idli** — ₹65 *(Temple-style spiced idli with pepper, cumin, ginger & curry leaves)*
- **Podi Idli** — ₹70 *(Steamed idlis tossed in spicy gun powder podi & hot sesame oil/ghee)*

### 2. 🥞 Dosa
- **Plain Dosa** — ₹60 *(Golden crispy crepe with sambar and fresh chutneys)*
- **Masala Dosa** — ₹80 *(Crispy dosa stuffed with spiced potato and caramelized onion masala)*
- **Mysore Masala Dosa** — ₹95 *(Crispy dosa smeared with spicy red chutney and potato mash)*
- **Onion Dosa** — ₹80 *(Crispy crepe topped with chopped sweet onions and green chilies)*
- **Ghee Roast Dosa** — ₹100 *(Paper-thin, ultra-crispy cone dosa roasted in fragrant ghee)*

### 3. 🍳 Uttapam
- **Plain Uttapam** — ₹65 *(Thick, soft and fluffy fermented savory pancake)*
- **Onion Uttapam** — ₹75 *(Thick pancake topped with caramelized sweet red onions)*
- **Tomato Uttapam** — ₹75 *(Fluffy uttapam studded with ripe juicy tomatoes and cilantro)*
- **Vegetable Uttapam** — ₹85 *(Loaded with carrots, capsicum, onions, and tomatoes)*
- **Cheese Uttapam** — ₹100 *(Topped with a molten layer of grated cheese and herbs)*

### 4. 🍩 Vada
- **Medu Vada** — ₹40 *(2 pcs golden-fried crispy urad dal fritters with fluffy interior)*
- **Sambar Vada** — ₹55 *(Crispy medu vadas submerged in hot piping shallot sambar)*
- **Rasam Vada** — ₹55 *(Crispy vadas soaked in tangy, pepper-infused tomato rasam)*
- **Curd Vada** — ₹60 *(Soft vadas steeped in thick seasoned creamy curd with boondi)*
- **Masala Vada** — ₹35 *(2 pcs crunchy coarse chana dal patties with fennel and curry leaves)*

### 5. 🍛 Rice & Meals
- **Lemon Rice** — ₹70 *(Turmeric tempered rice tossed with fresh lemon and crunchy peanuts)*
- **Tamarind Rice** — ₹75 *(Temple-style Puliyodarai rice with roasted spices and peanuts)*
- **Curd Rice** — ₹65 *(Soothing creamy yogurt rice tempered with mustard, ginger, and pomegranate)*
- **Coconut Rice** — ₹75 *(Aromatic rice tossed with fresh grated coconut, cashews, and chilies)*
- **South Indian Mini Meals** — ₹130 *(Steamed rice, sambar, rasam, kootu, poriyal, curd, appalam & pickle)*

### 6. ☕ Beverages
- **Filter Coffee** — ₹30 *(Authentic South Indian chicory filter coffee frothed in dabarah & tumbler)*
- **Masala Tea** — ₹25 *(Strong spiced tea brewed with fresh cardamom, ginger, and milk)*
- **Buttermilk** — ₹25 *(Chilled spiced churned yogurt Neer Mor with ginger and curry leaves)*
- **Fresh Lime Soda** — ₹40 *(Freshly squeezed lime juice with sparkling bubbly soda)*
- **Rose Milk** — ₹45 *(Sweet chilled milk flavored with aromatic rose extract and sabja seeds)*

---

## 🚀 Running the Application

### Option A: Public Remote Access (For Other Laptops & Wi-Fi Networks)
1. Double-click **`start-public.bat`** (or run `node launch-public.js`).
2. An open-source HTTPS public tunnel (`https://*.trycloudflare.com`) is generated immediately.
3. Share this public link with anyone on their mobile phone, tablet, or laptop from any Wi-Fi or cellular network!

### Option B: Local-Only Launch
1. Double-click **`start.bat`** (or run `node server.js`).
2. Access in browser: **http://localhost:3000**

### URLs & Features
- **Public Customer Ordering**: Your live HTTPS link (e.g. `https://*.trycloudflare.com`)
- **Order History**: Click **"📜 Order History"** in the navigation header to view past orders and live statuses even across page refreshes.
- **Order Tracking**: `/#track` or `/#track/{orderNumber}`
- **Counter Staff Dashboard**: `/#counter` (Login with `sigma` / `123123123` or `staff` / `counter123`)

---

## 🔑 Default Staff Credentials

| Role | Username | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Counter Staff** | `staff` | `counter123` | View/manage live orders, update status, adjust stock |
| **Supervisor** | `admin` | `admin123` | Full administrative access & audit logs |

> Click the **"⚡ Quick Fill Demo"** button on the staff login modal to auto-populate credentials.

---

## 🧪 Automated Tests
Run tests anytime:
```powershell
npm.cmd test
# or: node --test test/app.test.js
```
All 13 automated tests pass with 100% green status.
