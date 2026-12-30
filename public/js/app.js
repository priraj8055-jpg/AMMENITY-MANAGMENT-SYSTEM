// app.js - Customer Online Ordering & Real-Time Tracking Application (South Indian Menu)
(function () {
  'use strict';

  // Helper to format currency consistently in INR, e.g. ₹40, ₹130, ₹1,250
  function formatCurrency(amount) {
    if (amount === null || amount === undefined || isNaN(amount)) {
      return 'Price not set';
    }
    const num = Math.round(Number(amount) || 0);
    return '₹' + num.toLocaleString('en-IN');
  }

  // Application State
  const state = {
    info: null,
    categories: [],
    menuItems: [],
    selectedSlot: 'all', // 'all', 'breakfast', 'afternoon', 'snacks', 'dinner'
    searchQuery: '',
    selectedDietary: 'all',
    cart: JSON.parse(localStorage.getItem('fc_cart') || '[]'),
    currentOrder: JSON.parse(localStorage.getItem('fc_last_order') || 'null'),
    orderHistory: JSON.parse(localStorage.getItem('fc_order_history') || '[]'),
    activeView: 'menu', // 'menu', 'staff'
    checkoutInProgress: false,
    otpSent: false,
    otpTimer: 0,
    otpInterval: null,
    editingOrder: null
  };

  // DOM Elements
  const els = {
    heroTitle: document.getElementById('heroTitle'),
    heroTagline: document.getElementById('heroTagline'),
    infoOpeningHours: document.getElementById('infoOpeningHours'),
    infoPhone: document.getElementById('infoPhone'),
    infoAddress: document.getElementById('infoAddress'),
    mealSlotNav: document.getElementById('mealSlotNav'),
    menuGrid: document.getElementById('menuGrid'),
    searchInput: document.getElementById('searchInput'),
    dietaryPills: document.getElementById('dietaryPills'),
    cartBtn: document.getElementById('cartBtn'),
    cartCountBadge: document.getElementById('cartCountBadge'),
    cartDrawerBackdrop: document.getElementById('cartDrawerBackdrop'),
    closeCartBtn: document.getElementById('closeCartBtn'),
    cartItemsList: document.getElementById('cartItemsList'),
    cartSubtotal: document.getElementById('cartSubtotal'),
    cartTotal: document.getElementById('cartTotal'),
    checkoutBtn: document.getElementById('checkoutBtn'),
    paymentConfirmedCheckbox: document.getElementById('paymentConfirmedCheckbox'),
    upiStatusBadge: document.getElementById('upiStatusBadge'),
    custName: document.getElementById('custName'),
    custPhone: document.getElementById('custPhone'),
    orderNotes: document.getElementById('orderNotes'),
    cartConflictAlert: document.getElementById('cartConflictAlert'),
    otpSection: document.getElementById('otpSection'),
    custOtpInput: document.getElementById('custOtpInput'),
    otpErrorMsg: document.getElementById('otpErrorMsg'),
    otpTimerLabel: document.getElementById('otpTimerLabel'),
    btnResendOtp: document.getElementById('btnResendOtp'),
    
    // Views
    menuView: document.getElementById('menuView'),
    staffView: document.getElementById('staffView'),
    
    // Nav tabs & Order History
    tabMenu: document.getElementById('tabMenu'),
    tabStaff: document.getElementById('tabStaff'),
    btnOrderHistory: document.getElementById('btnOrderHistory'),
    orderHistoryBadge: document.getElementById('orderHistoryBadge'),
    btnHeroOrderHistory: document.getElementById('btnHeroOrderHistory'),
    orderHistoryModal: document.getElementById('orderHistoryModal'),
    closeOrderHistoryModalBtn: document.getElementById('closeOrderHistoryModalBtn'),
    btnCloseHistoryFooter: document.getElementById('btnCloseHistoryFooter'),
    btnRefreshHistory: document.getElementById('btnRefreshHistory'),
    orderHistoryList: document.getElementById('orderHistoryList'),
    orderHistorySummaryText: document.getElementById('orderHistorySummaryText'),
    btnHeaderSignOut: document.getElementById('btnHeaderSignOut'),
    btnShowQrCode: document.getElementById('btnShowQrCode'),

    // Receipt Modal Elements
    receiptModal: document.getElementById('receiptModal'),
    receiptModalBody: document.getElementById('receiptModalBody'),
    closeReceiptModalBtn: document.getElementById('closeReceiptModalBtn'),
    btnCloseReceiptBtn: document.getElementById('btnCloseReceiptBtn'),
    phoneErrorMsg: document.getElementById('phoneErrorMsg'),
    kitchenStatusBadge: document.getElementById('kitchenStatusBadge'),
    infoKitchenStatus: document.getElementById('infoKitchenStatus'),

    // QR Modal
    qrModal: document.getElementById('qrModal'),
    closeQrModalBtn: document.getElementById('closeQrModalBtn'),
    commonOrderLinkInput: document.getElementById('commonOrderLinkInput'),
    btnCopyOrderLink: document.getElementById('btnCopyOrderLink'),

    // Edit Order Modal Elements
    editCustomerOrderModal: document.getElementById('editCustomerOrderModal'),
    closeEditCustomerOrderModalBtn: document.getElementById('closeEditCustomerOrderModalBtn'),
    btnCancelCustomerOrderEdit: document.getElementById('btnCancelCustomerOrderEdit'),
    btnSaveCustomerOrderEdit: document.getElementById('btnSaveCustomerOrderEdit'),
    editCustomerOrderItemsList: document.getElementById('editCustomerOrderItemsList'),
    editOrderNotesInput: document.getElementById('editOrderNotesInput'),
    editOrderPrevTotal: document.getElementById('editOrderPrevTotal'),
    editOrderNewTotal: document.getElementById('editOrderNewTotal'),
    editOrderReconciliationMsg: document.getElementById('editOrderReconciliationMsg'),

    toastContainer: document.getElementById('toastContainer')
  };

  // Toast Notification System
  window.showToast = function (message, type = 'info', duration = 4000) {
    if (!els.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✓' : type === 'error' ? '⚠' : 'ℹ';
    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  };

  // Save cart to localStorage
  function persistCart() {
    localStorage.setItem('fc_cart', JSON.stringify(state.cart));
    updateCartBadge();
  }

  function updateCartBadge() {
    const totalCount = state.cart.reduce((sum, it) => sum + it.quantity, 0);
    if (els.cartCountBadge) {
      els.cartCountBadge.textContent = totalCount;
      els.cartCountBadge.style.display = totalCount > 0 ? 'inline-block' : 'none';
    }
  }

  // ==========================================================
  // CUSTOMER ORDER HISTORY MANAGEMENT (PERSISTENT & REAL-TIME)
  // ==========================================================
  function loadOrderHistory() {
    try {
      const stored = localStorage.getItem('fc_order_history');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not parse order history:', e);
    }
    return [];
  }

  function saveOrderToHistory(order) {
    if (!order) return;
    const history = loadOrderHistory();
    const idx = history.findIndex(o => (o.internal_order_id && o.internal_order_id === order.internal_order_id) || (o.id && o.id === order.id) || (o.order_number && o.order_number === order.order_number));
    if (idx >= 0) {
      history[idx] = { ...history[idx], ...order };
    } else {
      history.unshift(order);
    }
    const trimmed = history.slice(0, 50);
    localStorage.setItem('fc_order_history', JSON.stringify(trimmed));
    updateOrderHistoryBadge();
    if (els.orderHistoryModal && els.orderHistoryModal.classList.contains('open')) {
      renderOrderHistory();
    }
  }

  function updateOrderInHistory(order) {
    if (!order) return;
    const history = loadOrderHistory();
    const idx = history.findIndex(o => (o.internal_order_id && o.internal_order_id === order.internal_order_id) || (o.id && o.id === order.id) || (o.order_number && o.order_number === order.order_number));
    if (idx >= 0) {
      history[idx] = { ...history[idx], ...order };
      localStorage.setItem('fc_order_history', JSON.stringify(history));
      updateOrderHistoryBadge();
      if (els.orderHistoryModal && els.orderHistoryModal.classList.contains('open')) {
        renderOrderHistory();
      }
    }
  }

  function updateOrderHistoryBadge() {
    const history = loadOrderHistory();
    if (els.orderHistoryBadge) {
      els.orderHistoryBadge.textContent = history.length;
      els.orderHistoryBadge.style.display = history.length > 0 ? 'inline-block' : 'none';
    }
    if (els.orderHistorySummaryText) {
      els.orderHistorySummaryText.textContent = `${history.length} order${history.length === 1 ? '' : 's'} saved on this device`;
    }
  }

  function getStatusBadgeLabel(status) {
    switch (status) {
      case 'READY':
      case 'READY_FOR_PICKUP':
        return '🔔 Ready for Pickup';
      case 'PREPARING':
        return '🔥 Preparing';
      case 'ACCEPTED':
        return '👍 Accepted';
      case 'NEW':
        return '📝 Received at Counter';
      case 'COMPLETED':
        return '✅ Completed';
      case 'CANCELLED':
        return '❌ Cancelled';
      default:
        return status || 'Pending';
    }
  }

  function renderOrderHistory() {
    if (!els.orderHistoryList) return;
    const history = loadOrderHistory();
    updateOrderHistoryBadge();

    if (history.length === 0) {
      els.orderHistoryList.innerHTML = `
        <div style="text-align: center; padding: 3rem 1rem; color: #64748b; background: #f8fafc; border-radius: var(--radius-md); border: 1px dashed var(--border);">
          <div style="font-size: 2.75rem; margin-bottom: 0.5rem;">🧾</div>
          <h4 style="font-weight: 700; color: var(--text-main);">No saved orders yet</h4>
          <p style="font-size: 0.85rem; margin-top: 0.35rem; max-width: 320px; margin-left: auto; margin-right: auto;">
            When you complete an order, your order details and live receipt will be saved here so you can easily track it anytime.
          </p>
          <button class="add-cart-btn" onclick="window.customerApp.closeOrderHistory(); window.customerApp.switchView('menu');" style="margin-top: 1rem; width: auto; padding: 0.5rem 1.25rem;">
            🍽️ Browse Menu & Order
          </button>
        </div>
      `;
      return;
    }

    els.orderHistoryList.innerHTML = history.map(order => {
      const istTime = formatISTDateTime(order.created_at);
      const status = order.status || 'NEW';
      const statusLabel = getStatusBadgeLabel(status);
      
      const itemsSummary = (order.items && order.items.length > 0)
        ? order.items.map(it => `${it.quantity}x ${it.item_name || it.name}`).join(', ')
        : (order.item_count ? `${order.item_count} items` : 'Items list saved');

      return `
        <div class="order-history-card">
          <div class="order-history-card-header">
            <div>
              <div class="order-history-num" style="font-size: 1rem; font-weight: 800; color: #1e293b;">
                <span>🍽️</span> ${order.customer_name || 'Customer Order'}
              </div>
              <div class="order-history-date">${istTime.full}</div>
            </div>
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.25rem;">
              <div class="order-history-status-badge ${status}">
                ${statusLabel}
              </div>
              <span style="font-size: 0.72rem; font-weight:800; padding:1px 6px; border-radius:10px; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd;">
                ${order.payment_status || 'Customer confirmed payment'}
              </span>
            </div>
          </div>

          <div class="order-history-items-summary" title="${itemsSummary}">
            <strong>Order Items:</strong> ${itemsSummary}
          </div>

          <!-- Integrated Live Tracking Timeline Inside Order History Card -->
          <div style="margin: 0.75rem 0; padding: 0.65rem 0.85rem; background: #f8fafc; border: 1px solid var(--border); border-radius: var(--radius-sm); font-size: 0.82rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.4rem;">
              <span style="font-weight: 700; color: #334155;">Live Status:</span>
              <strong style="color: var(--primary);">${statusLabel}</strong>
            </div>
            <div style="display: flex; gap: 0.35rem; align-items: center;">
              <div style="flex: 1; height: 6px; border-radius: 3px; background: #22c55e;"></div>
              <div style="flex: 1; height: 6px; border-radius: 3px; background: ${status === 'ACCEPTED' || status === 'COMPLETED' ? '#22c55e' : '#cbd5e1'};"></div>
              <div style="flex: 1; height: 6px; border-radius: 3px; background: ${status === 'COMPLETED' ? '#22c55e' : '#cbd5e1'};"></div>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 0.7rem; color: #64748b; margin-top: 0.25rem;">
              <span>Received</span>
              <span>Accepted</span>
              <span>Completed</span>
            </div>
          </div>

          <div class="order-history-card-footer" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
            <div>
              <span style="font-size: 0.78rem; color: var(--text-muted);">Total:</span>
              <span class="order-history-total">${formatCurrency(order.total)}</span>
            </div>
            <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
              ${status === 'NEW' ? `
                <button type="button" class="nav-tab-btn" onclick="window.customerApp.openEditCustomerOrder('${order.internal_order_id || order.id || order.order_number}')" style="background:#eff6ff; color:#1d4ed8; border:1px solid #93c5fd; font-size:0.78rem; padding:0.35rem 0.65rem;" title="Edit items before order is accepted by counter staff">
                  ✏️ Edit Order
                </button>
              ` : `
                <span style="font-size: 0.72rem; color: #64748b; font-style: italic;">Accepted • edits locked</span>
              `}
              <button type="button" class="order-history-track-btn" onclick="window.customerApp.showOrderReceipt('${order.internal_order_id || order.id || order.order_number}')">
                <span>🧾 View Bill Receipt →</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function openOrderHistory() {
    renderOrderHistory();
    if (els.orderHistoryModal) els.orderHistoryModal.classList.add('open');
    refreshOrderHistoryStatuses();
  }

  function closeOrderHistory() {
    if (els.orderHistoryModal) els.orderHistoryModal.classList.remove('open');
  }

  async function refreshOrderHistoryStatuses() {
    const history = loadOrderHistory();
    if (history.length === 0) return;

    const recentOrders = history.slice(0, 8);
    let updated = false;

    await Promise.all(recentOrders.map(async (ord) => {
      try {
        const res = await fetch(`/api/orders/${ord.order_number}`);
        if (res.status === 200) {
          const json = await res.json();
          if (json && json.data) {
            const idx = history.findIndex(h => h.order_number === ord.order_number);
            if (idx >= 0 && (history[idx].status !== json.data.status || !history[idx].items || history[idx].items.length === 0)) {
              history[idx] = { ...history[idx], ...json.data };
              updated = true;
            }
          }
        }
      } catch (e) {
        // silent fail on network glitch
      }
    }));

    if (updated) {
      localStorage.setItem('fc_order_history', JSON.stringify(history));
      if (els.orderHistoryModal && els.orderHistoryModal.classList.contains('open')) {
        renderOrderHistory();
      }
    }
  }

  function trackFromHistory(orderNumber) {
    showOrderReceipt(orderNumber);
  }

  // Display receipt modal for an order (with order number, items, total, payment status, date/time)
  async function showOrderReceipt(orderNumber) {
    let order = state.currentOrder && state.currentOrder.order_number === orderNumber ? state.currentOrder : null;
    if (!order) {
      const history = loadOrderHistory();
      order = history.find(o => o.order_number === orderNumber) || null;
    }

    try {
      const res = await fetch(`/api/orders/${orderNumber}`);
      if (res.status === 200) {
        const json = await res.json();
        if (json && json.data) {
          order = json.data;
          updateOrderInHistory(order);
        }
      }
    } catch (e) {}

    if (!order) {
      showToast('Order details not found.', 'error');
      return;
    }

    renderReceiptModal(order);
    if (els.receiptModal) els.receiptModal.classList.add('open');
  }

  function closeReceiptModal() {
    if (els.receiptModal) els.receiptModal.classList.remove('open');
  }

  function renderReceiptModal(order) {
    if (!els.receiptModalBody) return;

    const istTime = formatISTDateTime(order.created_at);
    const statusLabel = getStatusBadgeLabel(order.status);
    const isPaid = order.payment_status === 'PAID';

    const itemsHtml = (order.items || []).map(it => `
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="font-weight: 700; padding: 0.6rem 0.4rem;">${it.item_name}</td>
        <td style="text-align: center; padding: 0.6rem 0.4rem;">${it.quantity}</td>
        <td style="text-align: right; padding: 0.6rem 0.4rem;">${formatCurrency(it.unit_price)}</td>
        <td style="text-align: right; font-weight: 700; padding: 0.6rem 0.4rem;">${formatCurrency(it.subtotal)}</td>
      </tr>
    `).join('');

    els.receiptModalBody.innerHTML = `
      <div class="bill-box" style="margin: 0; box-shadow: none; border: none; padding: 0;">
        <div class="bill-header" style="text-align: center; margin-bottom: 1rem; border-bottom: 2px solid var(--border); padding-bottom: 0.75rem;">
          <h2 style="font-size: 1.35rem; font-weight: 900; color: var(--primary);">Sri Eshwar College, Coimbatore</h2>
          <div style="font-size: 1.05rem; font-weight: 800; color: #1e293b; margin-top: 0.15rem;">Amenity Center</div>
          <p style="font-size: 0.82rem; color: #64748b; margin-top: 0.25rem;">Kitchen Hours: 8:00 AM – 9:00 PM • Phone: +91 9003884444</p>
          <div style="display: inline-block; background: #e0f2fe; padding: 0.35rem 0.85rem; border-radius: var(--radius-full); font-weight: 800; font-size: 1.05rem; margin-top: 0.5rem; letter-spacing: 0.03em; color: #0369a1; border: 1px solid #bae6fd;">
            ✓ Order Confirmed Receipt
          </div>
        </div>

        <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 0.75rem 1rem; margin-bottom: 1rem; font-size: 0.85rem;">
          <div class="bill-row">
            <span style="color: #64748b;">Customer Name:</span>
            <strong>${order.customer_name}</strong>
          </div>
          <div class="bill-row">
            <span style="color: #64748b;">Mobile Number:</span>
            <strong>${order.customer_phone}</strong>
          </div>
          <div class="bill-row">
            <span style="color: #64748b;">Order Date:</span>
            <strong>${istTime.dateFormatted}</strong>
          </div>
          <div class="bill-row">
            <span style="color: #64748b;">Time:</span>
            <strong>${istTime.timeFormatted}</strong>
          </div>
          <div class="bill-row">
            <span style="color: #64748b;">Payment Status:</span>
            <strong style="color: #0369a1;">${order.payment_status || 'Customer confirmed payment'}</strong>
          </div>
          <div class="bill-row">
            <span style="color: #64748b;">Order Status:</span>
            <strong style="color: var(--primary);">${statusLabel}</strong>
          </div>
          ${order.notes ? `
          <div class="bill-row" style="color: #b45309;">
            <span>Instructions:</span>
            <strong>"${order.notes}"</strong>
          </div>` : ''}
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-top: 1rem; font-size: 0.88rem;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid var(--border);">
              <th style="text-align: left; padding: 0.5rem 0.4rem;">Item Name</th>
              <th style="text-align: center; padding: 0.5rem 0.4rem;">Qty</th>
              <th style="text-align: right; padding: 0.5rem 0.4rem;">Price</th>
              <th style="text-align: right; padding: 0.5rem 0.4rem;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
          <tfoot>
            <tr style="border-top: 2px solid var(--text-main);">
              <td colspan="3" style="text-align: right; font-weight: 800; padding: 0.75rem 0.4rem; font-size: 1.05rem;">
                Total Amount (INR):
              </td>
              <td style="text-align: right; font-weight: 900; color: var(--primary); padding: 0.75rem 0.4rem; font-size: 1.25rem;">
                ${formatCurrency(order.total)}
              </td>
            </tr>
          </tfoot>
        </table>

        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: var(--radius-sm); padding: 0.75rem; margin-top: 1rem; font-size: 0.82rem; color: #166534; text-align: center;">
          ✅ Please present this receipt at Counter #1 to collect your meal when ready.
        </div>
      </div>
    `;
  }

  // Fetch initial data
  async function init() {
    try {
      // Migrate fc_last_order into order history if needed
      if (state.currentOrder && state.currentOrder.order_number) {
        saveOrderToHistory(state.currentOrder);
      }
      updateOrderHistoryBadge();

      await Promise.all([fetchInfo(), fetchCategories(), fetchMenu()]);
      setupEventListeners();
      setupSSEListeners();
      renderMenu();
      updateCartBadge();
      updateOrderHistoryBadge();
      initLiveClock();
      checkAuthStatusHeader();

      // Check URL hash for direct routing e.g. #counter, #order or #track
      handleRouteHash();
      window.addEventListener('hashchange', handleRouteHash);
    } catch (err) {
      console.error('Initialization error:', err);
      showToast('Failed to load menu data. Please refresh.', 'error');
    }
  }

  // Update header signout button if logged in
  async function checkAuthStatusHeader() {
    try {
      const res = await fetch('/api/auth/me');
      if (res.status === 200) {
        if (els.btnHeaderSignOut) els.btnHeaderSignOut.style.display = 'inline-flex';
      } else {
        if (els.btnHeaderSignOut) els.btnHeaderSignOut.style.display = 'none';
      }
    } catch (e) {
      if (els.btnHeaderSignOut) els.btnHeaderSignOut.style.display = 'none';
    }
  }

  function handleRouteHash() {
    const hash = window.location.hash;
    if (hash === '#counter' || hash === '#admin' || hash === '#staff' || hash === '#stock' || hash === '#update-stock') {
      switchView('staff');
      if ((hash === '#stock' || hash === '#update-stock') && window.staffApp && window.staffApp.switchSubTab) {
        window.staffApp.switchSubTab('stockAvailability');
      }
    } else {
      switchView('menu');
    }
  }

  function switchView(viewName) {
    state.activeView = viewName;

    // Reset tab active states
    if (els.tabMenu) els.tabMenu.classList.remove('active');
    if (els.tabStaff) els.tabStaff.classList.remove('active');

    if (els.menuView) els.menuView.style.display = 'none';
    if (els.staffView) els.staffView.style.display = 'none';

    if (viewName === 'staff') {
      if (els.tabStaff) els.tabStaff.classList.add('active');
      window.location.hash = '#counter';
      if (window.staffApp && window.staffApp.onViewActive) {
        window.staffApp.onViewActive();
      }
    } else {
      document.getElementById('staffLoginModal')?.classList.remove('open');
      // Default to menu
      if (els.tabMenu) els.tabMenu.classList.add('active');
      if (els.menuView) els.menuView.style.display = 'block';
      window.location.hash = '#order';
    }

    checkAuthStatusHeader();
  }

  // API Calls
  async function fetchInfo() {
    const res = await fetch('/api/info');
    const json = await res.json();
    state.info = json.data;
    if (els.heroTitle) els.heroTitle.textContent = json.data.name;
    if (els.heroTagline) els.heroTagline.textContent = json.data.tagline;
    if (els.infoOpeningHours) els.infoOpeningHours.textContent = json.data.opening_hours;
    if (els.infoPhone) els.infoPhone.textContent = json.data.phone;
    if (els.infoAddress) els.infoAddress.textContent = json.data.address;

    // Update Kitchen status banner & badge
    if (json.data.kitchen) {
      const k = json.data.kitchen;
      if (els.kitchenStatusBadge) {
        els.kitchenStatusBadge.textContent = k.isOpen ? 'Kitchen Active • 8:00 AM – 9:00 PM' : 'Kitchen Closed (8:00 AM – 9:00 PM)';
        els.kitchenStatusBadge.className = k.isOpen ? 'status-badge-open' : 'status-badge-closed';
      }
      if (els.infoKitchenStatus) {
        els.infoKitchenStatus.textContent = k.isOpen ? 'Kitchen Active (Open)' : 'Closed (Opens 8:00 AM)';
        els.infoKitchenStatus.style.color = k.isOpen ? '#059669' : '#dc2626';
      }
    }

    // Also populate public ordering link
    if (els.commonOrderLinkInput) {
      const siteUrl = window.location.origin || (window.location.protocol + '//' + window.location.host);
      els.commonOrderLinkInput.value = siteUrl;
      const qrImg = document.getElementById('commonQrImg');
      if (qrImg) qrImg.src = `/api/qr?format=png&url=${encodeURIComponent(siteUrl)}`;
    }
  }

  async function fetchCategories() {
    const res = await fetch('/api/categories');
    const json = await res.json();
    state.categories = json.data;
  }

  async function fetchMenu() {
    const res = await fetch('/api/menu');
    const json = await res.json();
    state.menuItems = json.data;
    syncCartWithLiveMenu(state.menuItems);
    renderMenu();
    renderCart();
  }

  // Sync cart against updated stock / availability
  function syncCartWithLiveMenu(updatedItems) {
    let modified = false;
    state.cart = state.cart.map(cartItem => {
      const match = updatedItems.find(it => it.id === cartItem.id);
      if (!match || match.is_available === 0 || match.stock <= 0 || match.price === null) {
        modified = true;
        return null; // Remove unavailable or unpriced items
      }
      if (cartItem.quantity > match.stock) {
        cartItem.quantity = match.stock;
        modified = true;
      }
      cartItem.price = match.price;
      cartItem.name = match.name;
      cartItem.image_url = match.image_url;
      return cartItem;
    }).filter(Boolean);

    if (modified) {
      persistCart();
      renderCart();
    }
  }

  // Helper to get slug for an item
  function getItemSlug(item) {
    return item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  // Render Menu Grid based on selected slot, search, and dietary filter
  function renderMenu() {
    if (!els.menuGrid) return;

    let items = state.menuItems;

    // 1. Filter by 4 Meal-Time Sections: Breakfast, Afternoon, Snacks, Dinner
    if (state.selectedSlot !== 'all') {
      const targetSlot = state.selectedSlot.toLowerCase();
      items = items.filter(it => {
        if (it.category_slug && it.category_slug.toLowerCase() === targetSlot) return true;
        if (Array.isArray(it.slots)) {
          return it.slots.map(s => String(s).toLowerCase()).includes(targetSlot);
        }
        return false;
      });
    }

    // 2. Filter by search query
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase().trim();
      items = items.filter(it =>
        it.name.toLowerCase().includes(q) ||
        (it.description && it.description.toLowerCase().includes(q))
      );
    }

    // 3. Filter by dietary tags (Vegetarian vs Non-Veg)
    if (state.selectedDietary !== 'all') {
      if (state.selectedDietary === 'veg') {
        items = items.filter(it => {
          const tags = (it.dietary_tags || '').toLowerCase();
          const name = it.name.toLowerCase();
          return !tags.includes('non-vegetarian') && !tags.includes('egg') &&
                 !name.includes('chicken') && !name.includes('egg') && !name.includes('omelette');
        });
      } else if (state.selectedDietary === 'nonveg') {
        items = items.filter(it => {
          const tags = (it.dietary_tags || '').toLowerCase();
          const name = it.name.toLowerCase();
          return tags.includes('non-vegetarian') || tags.includes('egg') ||
                 name.includes('chicken') || name.includes('egg') || name.includes('omelette');
        });
      }
    }

    if (items.length === 0) {
      els.menuGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: #64748b;">
          <div style="font-size: 3rem; margin-bottom: 0.5rem;">🔍</div>
          <h3>No dishes found</h3>
          <p style="font-size: 0.9rem; margin-top: 0.25rem;">Try selecting another meal section or clearing search filters.</p>
        </div>
      `;
      return;
    }

    els.menuGrid.innerHTML = items.map(item => {
      const inCart = state.cart.find(c => c.id === item.id);
      const cartQty = inCart ? inCart.quantity : 0;
      const isPriceUnset = item.price === null || item.price === undefined;
      const isSoldOut = item.stock <= 0 || item.is_available === 0;
      const isLowStock = !isSoldOut && item.stock < 10;

      let stockBadgeHtml = '';
      if (isSoldOut) {
        stockBadgeHtml = `<span class="stock-tag out-of-stock">Out of Stock</span>`;
      } else if (isLowStock) {
        stockBadgeHtml = `<span class="stock-tag low-stock">Low Stock (${item.stock} left)</span>`;
      } else {
        stockBadgeHtml = `<span class="stock-tag in-stock">${item.stock} available</span>`;
      }

      // Dietary tags
      const tags = (item.dietary_tags || '').split(',').map(t => t.trim()).filter(Boolean);
      const tagsHtml = tags.map(t => {
        const lower = t.toLowerCase();
        const cls = lower.includes('non-veg') ? 'spicy' : lower.includes('egg') ? 'special' : 'halal';
        const icon = lower.includes('non-veg') ? '🍗 ' : lower.includes('egg') ? '🥚 ' : '🌱 ';
        return `<span class="diet-pill ${cls}">${icon}${t}</span>`;
      }).join('');

      // Image
      const slug = getItemSlug(item);
      const dishSvg = `/images/dishes/${slug}.svg`;
      const primaryImg = item.image_url || dishSvg;

      // Action Button or Quantity Stepper
      let actionHtml = '';
      if (isPriceUnset) {
        actionHtml = `<button class="add-cart-btn" disabled style="background: #94a3b8; cursor: not-allowed;">Price Pending</button>`;
      } else if (isSoldOut) {
        actionHtml = `<button class="add-cart-btn" disabled style="background: #ef4444; cursor: not-allowed;">Sold Out</button>`;
      } else if (cartQty > 0) {
        actionHtml = `
          <div class="qty-control">
            <button class="qty-btn" onclick="window.customerApp.updateQty(${item.id}, -1)">−</button>
            <span class="qty-value">${cartQty}</span>
            <button class="qty-btn" onclick="window.customerApp.updateQty(${item.id}, 1)" ${cartQty >= item.stock ? 'disabled' : ''}>+</button>
          </div>
        `;
      } else {
        actionHtml = `
          <button class="add-cart-btn" onclick="window.customerApp.addToCart(${item.id})">
            + Add to Order
          </button>
        `;
      }

      const displayPrice = isPriceUnset ? '<span style="color: #ea580c; font-size: 0.88rem; font-weight: 700;">Price not set</span>' : formatCurrency(item.price);

      return `
        <div class="menu-card ${isSoldOut || isPriceUnset ? 'sold-out' : ''}" data-id="${item.id}">
          <div class="menu-img-wrap">
            <img class="menu-img"
                 src="${primaryImg}"
                 alt="${item.name} - South Indian Dish"
                 loading="lazy"
                 onerror="this.onerror=null;this.src='/images/food-placeholder.svg';">
            ${stockBadgeHtml}
            <span class="category-tag">${item.category_name || 'South Indian'}</span>
          </div>
          <div class="menu-body">
            <div class="menu-title-row">
              <h3 class="menu-title">${item.name}</h3>
              <span class="menu-price">${displayPrice}</span>
            </div>
            <p class="menu-desc">${item.description || ''}</p>
            ${tagsHtml ? `<div class="menu-dietary-row">${tagsHtml}</div>` : ''}
            <div class="card-action-row">
              <span class="stock-note">
                ${isPriceUnset ? 'Staff will set price shortly' : (isSoldOut ? 'Unavailable right now' : `${item.stock} portions ready`)}
              </span>
              ${actionHtml}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Cart Management
  function addToCart(itemId) {
    const item = state.menuItems.find(it => it.id === itemId);
    if (!item) return;

    if (item.price === null || item.price === undefined) {
      showToast(`Cannot add "${item.name}" — price is pending staff setup.`, 'error');
      return;
    }

    if (item.stock <= 0 || item.is_available === 0) {
      showToast(`"${item.name}" is sold out.`, 'error');
      return;
    }

    const existing = state.cart.find(c => c.id === itemId);
    if (existing) {
      if (existing.quantity >= item.stock) {
        showToast(`Only ${item.stock} portions available for "${item.name}".`, 'info');
        return;
      }
      existing.quantity += 1;
    } else {
      state.cart.push({
        id: item.id,
        name: item.name,
        price: item.price,
        image_url: item.image_url,
        quantity: 1,
        maxStock: item.stock
      });
    }

    persistCart();
    renderMenu();
    renderCart();
    showToast(`Added "${item.name}" to cart`, 'success', 2000);
  }

  function updateQty(itemId, delta) {
    const item = state.menuItems.find(it => it.id === itemId);
    const cartItem = state.cart.find(c => c.id === itemId);
    if (!cartItem) return;

    const newQty = cartItem.quantity + delta;
    if (newQty <= 0) {
      removeFromCart(itemId);
      return;
    }

    if (item && newQty > item.stock) {
      showToast(`Maximum available stock is ${item.stock}.`, 'info');
      return;
    }

    cartItem.quantity = newQty;
    persistCart();
    renderMenu();
    renderCart();
  }

  function removeFromCart(itemId) {
    state.cart = state.cart.filter(c => c.id !== itemId);
    persistCart();
    renderMenu();
    renderCart();
  }

  async function refreshCartFromServer() {
    if (!state.cart || state.cart.length === 0) return;
    try {
      const res = await fetch('/api/cart/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: state.cart.map(c => ({ id: c.id, quantity: c.quantity })) })
      });
      if (res.status === 200) {
        const json = await res.json();
        if (json && json.success) {
          state.cart = json.refreshedItems || [];
          persistCart();
          renderCart();
          if (json.unavailableItems && json.unavailableItems.length > 0) {
            const names = json.unavailableItems.map(u => u.name).join(', ');
            showToast(`Some items are out of stock and were removed: ${names}`, 'error', 5000);
          } else if (json.adjustedItems && json.adjustedItems.length > 0) {
            const names = json.adjustedItems.map(a => `${a.name} (qty ${a.quantity})`).join(', ');
            showToast(`Quantities adjusted to current kitchen portions: ${names}`, 'info', 5000);
          }
        }
      }
    } catch (e) {
      console.warn('Cart refresh error:', e);
    }
  }

  function openCart() {
    renderCart();
    if (els.cartDrawerBackdrop) els.cartDrawerBackdrop.classList.add('open');
    if (state.cart.length > 0) {
      refreshCartFromServer();
    }
  }

  function closeCart() {
    if (els.cartDrawerBackdrop) els.cartDrawerBackdrop.classList.remove('open');
    if (els.cartConflictAlert) els.cartConflictAlert.style.display = 'none';
  }

  function renderCart() {
    if (!els.cartItemsList) return;

    if (state.cart.length === 0) {
      els.cartItemsList.innerHTML = `
        <div style="text-align: center; padding: 3rem 1rem; color: #64748b;">
          <div style="font-size: 3rem; margin-bottom: 0.5rem;">🛒</div>
          <h4>Your cart is empty</h4>
          <p style="font-size: 0.85rem; margin-top: 0.25rem;">Browse our South Indian breakfast, lunch, snacks and dinner items to start ordering!</p>
        </div>
      `;
      if (els.cartSubtotal) els.cartSubtotal.textContent = '₹0';
      if (els.cartTotal) els.cartTotal.textContent = '₹0';
      if (els.checkoutBtn) {
        els.checkoutBtn.disabled = true;
        els.checkoutBtn.innerHTML = '<span>I have paid</span>';
      }
      state.otpSent = false;
      if (els.otpSection) els.otpSection.style.display = 'none';
      return;
    }

    let subtotal = 0;
    els.cartItemsList.innerHTML = state.cart.map(item => {
      const lineTotal = item.price * item.quantity;
      subtotal += lineTotal;
      const liveItem = state.menuItems.find(it => it.id === item.id);
      const isMax = liveItem && item.quantity >= liveItem.stock;

      return `
        <div class="cart-item-row" data-id="${item.id}">
          <div class="cart-item-info">
            <div class="cart-item-name">${item.name}</div>
            <div class="cart-item-unit-price">${formatCurrency(item.price)} each</div>
          </div>
          <div class="cart-qty-control">
            <button class="qty-btn" onclick="window.customerApp.updateQty(${item.id}, -1)">−</button>
            <span class="qty-value">${item.quantity}</span>
            <button class="qty-btn" onclick="window.customerApp.updateQty(${item.id}, 1)" ${isMax ? 'disabled' : ''}>+</button>
          </div>
          <div class="cart-item-subtotal">${formatCurrency(lineTotal)}</div>
          <button class="cart-item-remove" onclick="window.customerApp.removeFromCart(${item.id})" title="Remove">✕</button>
        </div>
      `;
    }).join('');

    if (els.cartSubtotal) els.cartSubtotal.textContent = formatCurrency(subtotal);
    if (els.cartTotal) els.cartTotal.textContent = formatCurrency(subtotal);
    syncCheckoutButtonState();

    // Refresh dynamic UPI payment QR and mobile app deep link
    updateUpiPaymentInfo(subtotal);
  }

  function syncCheckoutButtonState() {
    const hasItems = state.cart.length > 0;
    const isPaidConfirmed = els.paymentConfirmedCheckbox ? els.paymentConfirmedCheckbox.checked : true;
    if (els.upiStatusBadge) {
      if (isPaidConfirmed && hasItems) {
        els.upiStatusBadge.textContent = 'Payment Confirmed ✓';
        els.upiStatusBadge.style.background = '#dcfce7';
        els.upiStatusBadge.style.color = '#15803d';
        els.upiStatusBadge.style.borderColor = '#86efac';
      } else {
        els.upiStatusBadge.textContent = 'Payment Pending';
        els.upiStatusBadge.style.background = '#fef3c7';
        els.upiStatusBadge.style.color = '#92400e';
        els.upiStatusBadge.style.borderColor = '#fde68a';
      }
    }
    if (els.checkoutBtn) {
      els.checkoutBtn.disabled = !hasItems || !isPaidConfirmed;
      els.checkoutBtn.innerHTML = state.otpSent ? '<span>Verify OTP & Place Order →</span>' : '<span>I have paid</span>';
    }
  }

  // Update UPI Payment Details with exact bill amount in INR
  function updateUpiPaymentInfo(amount) {
    const upiAmountEl = document.getElementById('upiCartAmount');
    const upiQrImg = document.getElementById('upiQrImage');
    const upiDeepLink = document.getElementById('btnUpiDeepLink');

    const formattedAmount = amount > 0 ? Number(amount).toFixed(2) : '0.00';
    if (upiAmountEl) upiAmountEl.textContent = `₹${formattedAmount}`;

    // Payee UPI: pritraj8055@okhdfcbank
    const upiUri = `upi://pay?pa=pritraj8055@okhdfcbank&pn=Amenity%20Menu&am=${formattedAmount}&cu=INR&tn=Order%20Payment`;

    if (upiDeepLink) {
      upiDeepLink.href = upiUri;
    }

    if (upiQrImg) {
      if (amount > 0) {
        upiQrImg.src = `/api/qr?format=png&url=${encodeURIComponent(upiUri)}`;
        upiQrImg.style.display = 'block';
      } else {
        upiQrImg.style.display = 'none';
      }
    }
  }

  // OTP Countdown & Resend
  function startOtpCountdown(seconds = 30) {
    if (state.otpInterval) clearInterval(state.otpInterval);
    state.otpTimer = seconds;
    if (els.btnResendOtp) els.btnResendOtp.style.display = 'none';
    if (els.otpTimerLabel) els.otpTimerLabel.textContent = `Resend in ${state.otpTimer}s`;

    state.otpInterval = setInterval(() => {
      state.otpTimer--;
      if (state.otpTimer <= 0) {
        clearInterval(state.otpInterval);
        state.otpInterval = null;
        if (els.otpTimerLabel) els.otpTimerLabel.textContent = '';
        if (els.btnResendOtp) els.btnResendOtp.style.display = 'inline-block';
      } else {
        if (els.otpTimerLabel) els.otpTimerLabel.textContent = `Resend in ${state.otpTimer}s`;
      }
    }, 1000);
  }

  async function handleResendOtp() {
    const rawPhone = els.custPhone ? els.custPhone.value.trim() : '';
    const cleanPhone = rawPhone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) return;

    if (els.btnResendOtp) els.btnResendOtp.disabled = true;
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const json = await res.json();
      if (res.status === 200 && json.success) {
        showToast(`New OTP sent to +91 ${cleanPhone}`, 'success');
        startOtpCountdown(30);
      } else {
        showToast(json.error || 'Failed to resend OTP', 'error');
      }
    } catch (e) {
      showToast('Network error resending OTP', 'error');
    } finally {
      if (els.btnResendOtp) els.btnResendOtp.disabled = false;
    }
  }

  // Handle Checkout & Order Placement (Two-step: I have paid -> Send OTP -> Enter OTP & Confirm Order)
  async function handleCheckout(e) {
    e.preventDefault();
    if (state.checkoutInProgress) {
      showToast('Order processing in progress. Please wait...', 'info');
      return;
    }

    if (state.cart.length === 0) {
      showToast('Please add items to your cart first.', 'error');
      return;
    }

    const customer_name = els.custName ? els.custName.value.trim() : '';
    const rawPhone = els.custPhone ? els.custPhone.value.trim() : '';
    const notes = els.orderNotes ? els.orderNotes.value.trim() : '';

    if (!customer_name) {
      showToast('Please fill in your name.', 'error');
      if (els.custName) els.custName.focus();
      return;
    }

    // Customer phone number: accept exactly 10 digits and block checkout if invalid
    const cleanPhone = rawPhone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      if (els.phoneErrorMsg) els.phoneErrorMsg.style.display = 'block';
      showToast('Customer phone number must be exactly 10 digits.', 'error');
      if (els.custPhone) els.custPhone.focus();
      return;
    } else {
      if (els.phoneErrorMsg) els.phoneErrorMsg.style.display = 'none';
    }

    if (els.paymentConfirmedCheckbox && !els.paymentConfirmedCheckbox.checked) {
      showToast('Payment is compulsory! Please pay and tick "I confirm I have paid" before placing your order.', 'error');
      els.paymentConfirmedCheckbox.focus();
      return;
    }

    // Direct checkout & order placement (OTP verification removed for this phase)
    state.checkoutInProgress = true;
    if (els.checkoutBtn) {
      els.checkoutBtn.disabled = true;
      els.checkoutBtn.innerHTML = `<span>Refreshing stock & placing order...</span>`;
    }

    try {
      // 1. Refresh live stock and prices from server before placing order
      const refreshRes = await fetch('/api/cart/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: state.cart.map(c => ({ id: c.id, quantity: c.quantity })) })
      });
      const refreshData = await refreshRes.json();
      if (!refreshRes.ok || !refreshData.success) {
        showToast(refreshData.error || 'Cart items out of date. Refreshing...', 'error');
        await fetchMenu();
        renderMenu();
        renderCart();
        return;
      }

      // 2. Direct order placement (with compulsory payment confirmation)
      const payload = {
        customer_name,
        customer_phone: cleanPhone,
        notes,
        payment_confirmed: true,
        items: state.cart.map(c => ({ id: c.id, quantity: c.quantity }))
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (res.status === 201 && json.success) {
        // Clear previous session completely for the next order
        state.cart = [];
        persistCart();
        closeCart();

        if (els.custName) els.custName.value = '';
        if (els.custPhone) els.custPhone.value = '';
        if (els.orderNotes) els.orderNotes.value = '';
        if (els.paymentConfirmedCheckbox) els.paymentConfirmedCheckbox.checked = false;
        syncCheckoutButtonState();

        updateUpiPaymentInfo(0);

        state.currentOrder = json.data;
        localStorage.setItem('fc_last_order', JSON.stringify(json.data));
        saveOrderToHistory(json.data);

        // Refresh menu and stock data from server
        await fetchMenu();
        renderMenu();

        if (window.soundFx) window.soundFx.playChime();
        showToast('🎉 Order placed successfully! Collect at Counter #1 when completed.', 'success', 6000);

        // Show receipt modal with order details
        renderReceiptModal(json.data);
        if (els.receiptModal) els.receiptModal.classList.add('open');
      } else if (res.status === 403 && json.code === 'KITCHEN_CLOSED') {
        showToast('Kitchen is currently Closed (Hours: 8:00 AM – 9:00 PM). Orders cannot be placed at this time.', 'error', 6000);
      } else if (res.status === 409 && json.code === 'INSUFFICIENT_STOCK') {
        const detailList = (json.details || []).map(d => `<li>${d.message || d.name}</li>`).join('');
        if (els.cartConflictAlert) {
          els.cartConflictAlert.innerHTML = `
            <strong>Stock conflict:</strong>
            <p>${json.error}</p>
            <ul>${detailList}</ul>
          `;
          els.cartConflictAlert.style.display = 'block';
        }
        showToast('Some items are no longer available in the requested quantity.', 'error', 6000);
        await fetchMenu();
        renderMenu();
        renderCart();
      } else {
        showToast(json.error || 'Failed to place order. Please try again.', 'error');
      }
    } catch (err) {
      showToast('Network error placing order. Please try again.', 'error');
    } finally {
      state.checkoutInProgress = false;
      if (els.checkoutBtn) {
        els.checkoutBtn.disabled = false;
        els.checkoutBtn.innerHTML = `<span>I have paid</span>`;
      }
    }
  }

  // ==========================================================
  // CUSTOMER ORDER EDIT (PRE-ACCEPTANCE ONLY)
  // ==========================================================
  async function openEditCustomerOrder(orderNumber) {
    try {
      const res = await fetch(`/api/orders/${orderNumber}`);
      if (res.status !== 200) {
        showToast('Could not load order details.', 'error');
        return;
      }
      const json = await res.json();
      const order = json.data;

      if (!order) {
        showToast('Order not found.', 'error');
        return;
      }

      if (order.status !== 'NEW') {
        showToast('Cannot edit order: It has already been accepted by counter staff.', 'error', 5000);
        return;
      }

      state.editingOrder = {
        order_number: order.order_number,
        prevTotal: order.total,
        items: (order.items || []).map(it => ({
          id: it.menu_item_id || it.id,
          name: it.item_name || it.name,
          unit_price: it.unit_price || it.price,
          quantity: it.quantity
        })),
        notes: order.notes || ''
      };

      renderEditOrderModal();
      if (els.editCustomerOrderModal) els.editCustomerOrderModal.classList.add('open');
    } catch (e) {
      console.error('Error opening edit order modal:', e);
      showToast('Network error loading order for edit.', 'error');
    }
  }

  function renderEditOrderModal() {
    if (!state.editingOrder) return;
    if (els.editOrderPrevTotal) els.editOrderPrevTotal.textContent = formatCurrency(state.editingOrder.prevTotal);
    if (els.editOrderNotesInput) els.editOrderNotesInput.value = state.editingOrder.notes;

    let newTotal = 0;
    if (els.editCustomerOrderItemsList) {
      els.editCustomerOrderItemsList.innerHTML = state.editingOrder.items.map((item, idx) => {
        const lineTotal = item.unit_price * item.quantity;
        newTotal += lineTotal;
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0.65rem; background: white; border: 1px solid var(--border); border-radius: var(--radius-sm);">
            <div>
              <div style="font-weight: 700; font-size: 0.88rem;">${item.name}</div>
              <div style="font-size: 0.78rem; color: var(--text-muted);">${formatCurrency(item.unit_price)} each</div>
            </div>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <button type="button" class="qty-btn" onclick="window.customerApp.updateEditItemQty(${idx}, -1)">−</button>
              <span style="font-weight: 800; min-width: 1.5rem; text-align: center;">${item.quantity}</span>
              <button type="button" class="qty-btn" onclick="window.customerApp.updateEditItemQty(${idx}, 1)">+</button>
              <span style="font-weight: 800; min-width: 3.5rem; text-align: right; color: var(--primary);">${formatCurrency(lineTotal)}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    if (els.editOrderNewTotal) els.editOrderNewTotal.textContent = formatCurrency(newTotal);

    const diff = newTotal - state.editingOrder.prevTotal;
    if (els.editOrderReconciliationMsg) {
      if (diff > 0) {
        els.editOrderReconciliationMsg.textContent = `Amount difference: +${formatCurrency(diff)} to pay at counter upon pickup`;
        els.editOrderReconciliationMsg.style.color = '#b45309';
      } else if (diff < 0) {
        els.editOrderReconciliationMsg.textContent = `Amount difference: -${formatCurrency(Math.abs(diff))} refund at counter upon pickup`;
        els.editOrderReconciliationMsg.style.color = '#15803d';
      } else {
        els.editOrderReconciliationMsg.textContent = `No change in bill total amount.`;
        els.editOrderReconciliationMsg.style.color = '#64748b';
      }
    }
  }

  function updateEditItemQty(index, change) {
    if (!state.editingOrder || !state.editingOrder.items[index]) return;
    const newQty = state.editingOrder.items[index].quantity + change;
    if (newQty <= 0) {
      if (state.editingOrder.items.length <= 1) {
        showToast('Order must contain at least one item.', 'error');
        return;
      }
      state.editingOrder.items.splice(index, 1);
    } else {
      state.editingOrder.items[index].quantity = newQty;
    }
    renderEditOrderModal();
  }

  function closeEditOrderModal() {
    if (els.editCustomerOrderModal) els.editCustomerOrderModal.classList.remove('open');
    state.editingOrder = null;
  }

  async function saveCustomerOrderEdit() {
    if (!state.editingOrder) return;
    const updatedItems = state.editingOrder.items.map(it => ({ id: it.id, quantity: it.quantity }));
    const updatedNotes = els.editOrderNotesInput ? els.editOrderNotesInput.value.trim() : '';

    if (updatedItems.length === 0) {
      showToast('Order must contain at least one item.', 'error');
      return;
    }

    if (els.btnSaveCustomerOrderEdit) {
      els.btnSaveCustomerOrderEdit.disabled = true;
      els.btnSaveCustomerOrderEdit.textContent = 'Saving...';
    }

    try {
      const res = await fetch(`/api/orders/${state.editingOrder.order_number}/edit`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: updatedItems, notes: updatedNotes })
      });
      const json = await res.json();

      if (res.status === 200 && json.success) {
        updateOrderInHistory(json.data);
        if (state.currentOrder && state.currentOrder.order_number === json.data.order_number) {
          state.currentOrder = json.data;
          localStorage.setItem('fc_last_order', JSON.stringify(json.data));
        }
        closeEditOrderModal();
        renderOrderHistory();
        showToast(`Order updated! ${json.reconciliation ? json.reconciliation.message : ''}`, 'success', 6000);
      } else if (res.status === 403) {
        showToast(json.error || 'Cannot edit order: It has already been accepted by counter staff.', 'error', 6000);
        closeEditOrderModal();
        renderOrderHistory();
      } else if (res.status === 409) {
        showToast(json.error || 'Insufficient stock for requested changes.', 'error', 6000);
      } else {
        showToast(json.error || 'Failed to update order.', 'error');
      }
    } catch (err) {
      console.error('Error saving order edit:', err);
      showToast('Network error updating order.', 'error');
    } finally {
      if (els.btnSaveCustomerOrderEdit) {
        els.btnSaveCustomerOrderEdit.disabled = false;
        els.btnSaveCustomerOrderEdit.textContent = 'Save & Update Order';
      }
    }
  }

  // Format time in user's local time format (e.g. 10:30:15 AM)
  function formatLocalTime(date) {
    const d = date ? new Date(date) : new Date();
    return d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  // Format date and time in user's local time format without Asia/Kolkata text
  function formatLocalDateTime(dateString) {
    const d = new Date(dateString || Date.now());
    const dateFormatted = d.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    const timeFormatted = formatLocalTime(d);
    return { dateFormatted, timeFormatted, full: `${dateFormatted} at ${timeFormatted}` };
  }
  const formatISTDateTime = formatLocalDateTime;

  // Live Clock in Browse Menu (updates continuously every second in local time format)
  function initLiveClock() {
    function updateClock() {
      const nowStr = formatLocalTime(new Date());
      const clockBoxEl = document.getElementById('browseClockTime');
      if (clockBoxEl) clockBoxEl.textContent = nowStr;
      const clockBadgeEl = document.getElementById('browseLiveClock');
      if (clockBadgeEl) clockBadgeEl.textContent = nowStr;
    }
    updateClock();
    setInterval(updateClock, 1000);
  }

  // Setup Event Listeners
  function setupEventListeners() {
    // Nav tabs
    if (els.tabMenu) els.tabMenu.addEventListener('click', () => switchView('menu'));
    if (els.tabStaff) els.tabStaff.addEventListener('click', () => switchView('staff'));

    // Header sign out button
    if (els.btnHeaderSignOut) {
      els.btnHeaderSignOut.addEventListener('click', async () => {
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
          if (window.staffApp && window.staffApp.logout) {
            window.staffApp.logout();
          } else {
            showToast('Signed out successfully', 'info');
            switchView('menu');
          }
        } catch (e) {
          switchView('menu');
        }
      });
    }

    // QR Modal buttons
    if (els.btnShowQrCode) {
      els.btnShowQrCode.addEventListener('click', () => {
        const siteUrl = window.location.origin || (window.location.protocol + '//' + window.location.host);
        const qrImg = document.getElementById('commonQrImg');
        if (qrImg) qrImg.src = `/api/qr?format=png&url=${encodeURIComponent(siteUrl)}`;
        if (els.commonOrderLinkInput) els.commonOrderLinkInput.value = siteUrl;
        if (els.qrModal) els.qrModal.classList.add('open');
      });
    }
    if (els.closeQrModalBtn) {
      els.closeQrModalBtn.addEventListener('click', () => {
        if (els.qrModal) els.qrModal.classList.remove('open');
      });
    }
    if (els.btnCopyOrderLink && els.commonOrderLinkInput) {
      els.btnCopyOrderLink.addEventListener('click', () => {
        els.commonOrderLinkInput.select();
        navigator.clipboard.writeText(els.commonOrderLinkInput.value).then(() => {
          showToast('Ordering link copied to clipboard!', 'success');
        }).catch(() => {
          showToast('Link ready to share: ' + els.commonOrderLinkInput.value, 'info');
        });
      });
    }

    // Cart Drawer Toggle
    if (els.cartBtn) els.cartBtn.addEventListener('click', openCart);
    if (els.closeCartBtn) els.closeCartBtn.addEventListener('click', closeCart);
    if (els.cartDrawerBackdrop) {
      els.cartDrawerBackdrop.addEventListener('click', (e) => {
        if (e.target === els.cartDrawerBackdrop) closeCart();
      });
    }

    // 4 Meal-Time Section navigation buttons
    if (els.mealSlotNav) {
      els.mealSlotNav.addEventListener('click', (e) => {
        const btn = e.target.closest('.meal-slot-btn');
        if (!btn) return;
        els.mealSlotNav.querySelectorAll('.meal-slot-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedSlot = btn.dataset.slot;
        renderMenu();
      });
    }

    // Search input
    if (els.searchInput) {
      els.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        renderMenu();
      });
    }

    // Dietary filter pills
    if (els.dietaryPills) {
      els.dietaryPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.dietary-pill');
        if (!pill) return;
        els.dietaryPills.querySelectorAll('.dietary-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.selectedDietary = pill.dataset.diet;
        renderMenu();
      });
    }

    // Checkout form submit
    const form = document.getElementById('checkoutForm');
    if (form) form.addEventListener('submit', handleCheckout);

    // Compulsory payment confirmation checkbox
    if (els.paymentConfirmedCheckbox) {
      els.paymentConfirmedCheckbox.addEventListener('change', syncCheckoutButtonState);
    }

    // Resend OTP button
    if (els.btnResendOtp) {
      els.btnResendOtp.addEventListener('click', handleResendOtp);
    }

    // Receipt modal close listeners
    if (els.closeReceiptModalBtn) {
      els.closeReceiptModalBtn.addEventListener('click', closeReceiptModal);
    }
    if (els.btnCloseReceiptBtn) {
      els.btnCloseReceiptBtn.addEventListener('click', closeReceiptModal);
    }
    if (els.receiptModal) {
      els.receiptModal.addEventListener('click', (e) => {
        if (e.target === els.receiptModal) closeReceiptModal();
      });
    }

    // Edit Order modal event listeners
    if (els.closeEditCustomerOrderModalBtn) {
      els.closeEditCustomerOrderModalBtn.addEventListener('click', closeEditOrderModal);
    }
    if (els.btnCancelCustomerOrderEdit) {
      els.btnCancelCustomerOrderEdit.addEventListener('click', closeEditOrderModal);
    }
    if (els.btnSaveCustomerOrderEdit) {
      els.btnSaveCustomerOrderEdit.addEventListener('click', saveCustomerOrderEdit);
    }
    if (els.editCustomerOrderModal) {
      els.editCustomerOrderModal.addEventListener('click', (e) => {
        if (e.target === els.editCustomerOrderModal) closeEditOrderModal();
      });
    }

    // Phone input validation on type
    if (els.custPhone) {
      els.custPhone.addEventListener('input', () => {
        const val = els.custPhone.value.replace(/\D/g, '');
        if (els.phoneErrorMsg) {
          els.phoneErrorMsg.style.display = (val.length > 0 && val.length !== 10) ? 'block' : 'none';
        }
      });
    }

    // Order History modal event listeners
    if (els.btnOrderHistory) {
      els.btnOrderHistory.addEventListener('click', openOrderHistory);
    }
    if (els.btnHeroOrderHistory) {
      els.btnHeroOrderHistory.addEventListener('click', openOrderHistory);
    }
    if (els.closeOrderHistoryModalBtn) {
      els.closeOrderHistoryModalBtn.addEventListener('click', closeOrderHistory);
    }
    if (els.btnCloseHistoryFooter) {
      els.btnCloseHistoryFooter.addEventListener('click', closeOrderHistory);
    }
    if (els.btnRefreshHistory) {
      els.btnRefreshHistory.addEventListener('click', refreshOrderHistoryStatuses);
    }
    if (els.orderHistoryModal) {
      els.orderHistoryModal.addEventListener('click', (e) => {
        if (e.target === els.orderHistoryModal) closeOrderHistory();
      });
    }
  }

  // Setup Real-Time Server-Sent Events (SSE)
  function setupSSEListeners() {
    if (!window.sseService) return;

    window.sseService.on('inventory:update', (data) => {
      if (data && data.items) {
        state.menuItems = data.items;
        syncCartWithLiveMenu(state.menuItems);
        renderMenu();
        renderCart();
      }
    });

    window.sseService.on('order:status', async () => {
      const number = state.currentOrder?.order_number;
      if (!number) return;
      try {
        const response = await fetch('/api/orders/' + encodeURIComponent(number));
        if (!response.ok) return;
        const { data } = await response.json();
        if (!data || state.currentOrder?.order_number !== number) return;
        const previousStatus = state.currentOrder.status;
        state.currentOrder = data;
        updateOrderInHistory(data);
        localStorage.setItem('fc_last_order', JSON.stringify(data));
        if (data.status === 'COMPLETED' && previousStatus !== 'COMPLETED') {
          if (window.soundFx) window.soundFx.playChime();
          showToast('Your order is completed. Please collect at Counter #1.', 'success', 8000);
        }
      } catch (_) {}
    });
  }

  // Export public customer app interface
  window.customerApp = {
    addToCart,
    updateQty,
    removeFromCart,
    switchView,
    formatCurrency,
    refreshMenu: fetchMenu,
    openOrderHistory,
    closeOrderHistory,
    trackFromHistory,
    showOrderReceipt,
    closeReceiptModal,
    loadOrderHistory,
    openEditCustomerOrder,
    updateEditItemQty,
    closeEditOrderModal
  };

  document.addEventListener('DOMContentLoaded', init);
})();
