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

## 🍛 Menu Sections & Dishes (24 Items Total)

Dishes are organized across four meal-time slots (**Breakfast**, **Afternoon**, **Snacks**, and **Dinner**), with several items available across multiple slots.

### 1. 🌅 Breakfast
- **Plain Idli** — ₹40 *(2 pcs steamed rice cakes with drumstick sambar & coconut chutney; also available in Dinner)*
- **Plain Dosa** — ₹70 *(Golden crispy crepe with sambar and fresh chutneys; also available in Dinner)*
- **Filter Coffee** — ₹30 *(Traditional South Indian filter coffee with chicory blend and frothy milk; also available in Snacks)*
- **Pongal** — ₹40 *(Steaming hot ven pongal seasoned with pure ghee, cumin, black pepper, ginger & cashews)*

### 2. ☀️ Afternoon
- **South Indian Meals** — ₹130 *(Steamed rice, sambar, rasam, kootu, poriyal, papad, curd & pickle)*
- **Curd Rice** — ₹65 *(Creamy curd rice tempered with mustard seeds, green chillies, ginger & curry leaves)*
- **Chicken Rice** — ₹100 *(Spiced street-style rice wok-tossed with chicken, eggs & seasonings; also available in Dinner)*
- **Veg Rice** — ₹90 *(Fragrant Basmati rice stir-fried with garden vegetables & spices; also available in Dinner)*
- **Chicken Noodles** — ₹100 *(Wok-tossed noodles with seasoned chicken shreds & veggies; also available in Dinner)*
- **Veg Noodles** — ₹90 *(Stir-fried noodles loaded with julienned vegetables & spices; also available in Dinner)*
- **Chicken Biriyani** — ₹100 *(Seeraga samba dum biriyani with succulent chicken & traditional spices)*
- **Kothu Parotta** — ₹100 *(Minced flaky parotta grilled with spicy salna, onions & curry leaves)*
- **Parotta Set** — ₹40 *(Pair of flaky layered parottas served with vegetable kurma / salna)*
- **Chappathi Set** — ₹40 *(Two soft whole wheat rotis served with mixed vegetable kurma & onion salad)*
- **Chicken 65** — ₹60 *(Crispy deep-fried marinated chicken cubes with curry leaves)*
- **Cone Icecream** — ₹35 *(Classic creamy scoop, crisp crunch; also available in Snacks)*

### 3. ☕ Snacks
- **Masala Tea** — ₹25 *(Strong hot milk tea infused with cardamom, ginger, cloves & cinnamon)*
- **Fresh Goli Soda** — ₹40 *(Chilled traditional marble soda pop with tangy lemon & chat flavoring)*
- **Rose Milk** — ₹45 *(Sweet chilled milk with aromatic rose essence & sabja seeds)*
- **Egg Puffs** — ₹30 *(Flaky golden puff pastry stuffed with spiced egg & caramelized onion masala)*
- **Veg Puffs** — ₹25 *(Flaky puff pastry baked with seasoned potatoes, carrots, peas & herbs)*
- **Mushroom pups** — ₹30 *(Flaky puff pastry with savory spiced mushroom filling)*

### 4. 🌙 Dinner
- **Egg Rice** — ₹90 *(Street-style fried rice scrambled with farm eggs, onions & masala)*
- **Omelette** — ₹20 *(Fluffy double-egg tawa omelette with onions, green chilies, black pepper & coriander)*

*(Plus Breakfast/Afternoon cross-slot items: **Plain Idli**, **Plain Dosa**, **Chicken Rice**, **Veg Rice**, **Chicken Noodles**, **Veg Noodles**)*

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
All 23 automated tests pass with 100% green status.
