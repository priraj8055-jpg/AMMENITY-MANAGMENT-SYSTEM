// staff.js - Counter Staff Dashboard Application (6 Integrated Sections)
(function () {
  'use strict';

  if (typeof window.showToast !== 'function') {
    window.showToast = function (message, type = 'info', duration = 4000) {
      const container = document.getElementById('toastContainer');
      if (!container) return;
      const toast = document.createElement('div');
      toast.className = `toast ${type}`;
      const icon = type === 'success' ? '✓' : type === 'error' ? '⚠' : 'ℹ';
      toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
      }, duration);
    };
  }

  // Helper to format currency consistently in INR, e.g. ₹40, ₹130, ₹1,250
  function formatCurrency(amount) {
    if (amount === null || amount === undefined || isNaN(amount)) {
      return 'Price not set';
    }
    const num = Math.round(Number(amount) || 0);
    return '₹' + num.toLocaleString('en-IN');
  }

  // Format date and time in Asia/Kolkata
  function formatIST(dateString) {
    const d = new Date(dateString || Date.now());
    const dateFormatted = d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    const timeFormatted = d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    return { dateFormatted, timeFormatted, full: `${dateFormatted} at ${timeFormatted}` };
  }

  function formatSlots(item) {
    if (Array.isArray(item.slots) && item.slots.length > 0) {
      return item.slots.join(', ');
    }
    if (typeof item.slots === 'string' && item.slots.trim()) {
      try {
        const parsed = JSON.parse(item.slots);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.join(', ');
      } catch (e) {
        return item.slots;
      }
    }
    return item.category_slug || 'breakfast';
  }

  function safeParseUser() {
    try {
      return JSON.parse(localStorage.getItem('fc_staff_user') || 'null');
    } catch (e) {
      return null;
    }
  }

  const staffState = {
    token: localStorage.getItem('fc_staff_token') || null,
    user: safeParseUser(),
    activeSubTab: 'orders', // 'orders', 'addDish', 'priceSettings', 'stockAvailability', 'outOfStock', 'profitLoss', 'logs'
    orderFilterStatus: 'ALL',
    orderSearchQuery: '',
    priceSearchQuery: '',
    stockSearchQuery: '',
    outOfStockSearchQuery: '',
    orders: [],
    menuItems: [],
    inventory: null,
    pnlData: null,
    selectedPnlDate: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), // YYYY-MM-DD
    logs: [],
    selectedCancelOrderId: null,
    knownOrderIds: new Set(),
    hasLoadedOrdersOnce: false,
    orderPollTimer: null
  };

  const staffEls = {
    staffLoginModal: document.getElementById('staffLoginModal'),
    staffLoginForm: document.getElementById('staffLoginForm'),
    staffUsernameInput: document.getElementById('staffUsernameInput'),
    staffPasswordInput: document.getElementById('staffPasswordInput'),
    staffLoginError: document.getElementById('staffLoginError'),

    staffDashboardContent: document.getElementById('staffDashboardContent'),
    staffUserDisplayName: document.getElementById('staffUserDisplayName'),
    staffRoleBadge: document.getElementById('staffRoleBadge'),
    staffLogoutBtn: document.getElementById('staffLogoutBtn'),
    staffSoundBtn: document.getElementById('staffSoundBtn'),
    staffQrBtn: document.getElementById('staffQrBtn'),

    // Sub tabs
    subtabOrders: document.getElementById('subtabOrders'),
    subtabAddDish: document.getElementById('subtabAddDish'),
    subtabPriceSettings: document.getElementById('subtabPriceSettings'),
    subtabStockAvailability: document.getElementById('subtabStockAvailability'),
    subtabOutOfStock: document.getElementById('subtabOutOfStock'),
    subtabProfitLoss: document.getElementById('subtabProfitLoss'),
    subtabLogs: document.getElementById('subtabLogs'),
    subtabOrdersCount: document.getElementById('subtabOrdersCount'),

    // Panels
    panelOrders: document.getElementById('panelOrders'),
    panelAddDish: document.getElementById('panelAddDish'),
    panelPriceSettings: document.getElementById('panelPriceSettings'),
    panelStockAvailability: document.getElementById('panelStockAvailability'),
    panelOutOfStock: document.getElementById('panelOutOfStock'),
    panelProfitLoss: document.getElementById('panelProfitLoss'),
    panelLogs: document.getElementById('panelLogs'),

    // Orders Filter & Grid
    staffOrderStatusFilters: document.getElementById('staffOrderStatusFilters'),
    staffOrderSearch: document.getElementById('staffOrderSearch'),
    staffOrdersGrid: document.getElementById('staffOrdersGrid'),

    // Add Dish Form elements
    addNewDishForm: document.getElementById('addNewDishForm'),
    newDishName: document.getElementById('newDishName'),
    newDishDesc: document.getElementById('newDishDesc'),
    newDishExpenditure: document.getElementById('newDishExpenditure'),
    newDishProfit: document.getElementById('newDishProfit'),
    newDishPrice: document.getElementById('newDishPrice'),
    newDishStock: document.getElementById('newDishStock'),
    newDishFileInput: document.getElementById('newDishFileInput'),
    btnTriggerUpload: document.getElementById('btnTriggerUpload'),
    newDishImagePreview: document.getElementById('newDishImagePreview'),
    newDishImageUrl: document.getElementById('newDishImageUrl'),

    // Price Settings Table & Search
    priceSearchInput: document.getElementById('priceSearchInput'),
    priceSettingsTableBody: document.getElementById('priceSettingsTableBody'),

    // Stock Availability Table & Low Stock Alert
    stockSearchInput: document.getElementById('stockSearchInput'),
    stockAvailabilityTableBody: document.getElementById('stockAvailabilityTableBody'),
    lowStockItemsList: document.getElementById('lowStockItemsList'),
    staffGlobalLowStockBanner: document.getElementById('staffGlobalLowStockBanner'),
    staffGlobalLowStockList: document.getElementById('staffGlobalLowStockList'),

    // Out of Stock Section
    outOfStockSearchInput: document.getElementById('outOfStockSearchInput'),
    outOfStockListContainer: document.getElementById('outOfStockListContainer'),

    // Profit & Loss elements
    pnlDateFilter: document.getElementById('pnlDateFilter'),
    btnRecordExpenseModal: document.getElementById('btnRecordExpenseModal'),
    pnlDailyDateLabel: document.getElementById('pnlDailyDateLabel'),
    pnlDailyRevenue: document.getElementById('pnlDailyRevenue'),
    pnlDailyExpenditure: document.getElementById('pnlDailyExpenditure'),
    pnlDailyProfit: document.getElementById('pnlDailyProfit'),
    pnlDailyOrders: document.getElementById('pnlDailyOrders'),
    pnlMonthLabel: document.getElementById('pnlMonthLabel'),
    pnlMonthlyRevenue: document.getElementById('pnlMonthlyRevenue'),
    pnlMonthlyExpenditure: document.getElementById('pnlMonthlyExpenditure'),
    pnlMonthlyProfit: document.getElementById('pnlMonthlyProfit'),
    pnlMonthlyOrders: document.getElementById('pnlMonthlyOrders'),
    pnlOrdersList: document.getElementById('pnlOrdersList'),
    pnlExpensesList: document.getElementById('pnlExpensesList'),

    // Expense Modal
    expenseModal: document.getElementById('expenseModal'),
    closeExpenseModalBtn: document.getElementById('closeExpenseModalBtn'),
    recordExpenseForm: document.getElementById('recordExpenseForm'),
    expenseAmount: document.getElementById('expenseAmount'),
    expenseCategory: document.getElementById('expenseCategory'),
    expenseNote: document.getElementById('expenseNote'),
    btnCancelExpense: document.getElementById('btnCancelExpense'),

    // Edit Dish Modal
    editDishModal: document.getElementById('editDishModal'),
    closeEditDishModalBtn: document.getElementById('closeEditDishModalBtn'),
    editDishForm: document.getElementById('editDishForm'),
    editDishId: document.getElementById('editDishId'),
    editDishName: document.getElementById('editDishName'),
    editDishDesc: document.getElementById('editDishDesc'),
    editDishExp: document.getElementById('editDishExp'),
    editDishProfit: document.getElementById('editDishProfit'),
    editDishPrice: document.getElementById('editDishPrice'),
    btnCancelEditDish: document.getElementById('btnCancelEditDish'),

    // Logs
    logsList: document.getElementById('logsList'),

    // Cancel modal
    cancelModal: document.getElementById('cancelModal'),
    cancelReasonInput: document.getElementById('cancelReasonInput'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    closeCancelModalBtn: document.getElementById('closeCancelModalBtn')
  };

  function getAuthHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${staffState.token}`
    };
  }

  async function init() {
    setupStaffEventListeners();
    setupSSEStaffListeners();

    if (staffState.token) {
      const isValid = await verifyCurrentSession();
      if (isValid) {
        renderStaffHeader();
        requestBrowserNotificationPermission();
        loadStaffData();
        startOrderPolling();
      } else {
        showLoginModal();
      }
    } else if (!document.getElementById('menuView')) {
      // Standalone admin/index.html: prompt login immediately
      showLoginModal();
    }
  }

  async function verifyCurrentSession() {
    try {
      const res = await fetch('/api/auth/me', { headers: getAuthHeaders() });
      if (res.status === 200) {
        const json = await res.json();
        staffState.user = json.user;
        localStorage.setItem('fc_staff_user', JSON.stringify(json.user));
        return true;
      }
      logout(false);
      return false;
    } catch (e) {
      return false;
    }
  }

  function requestBrowserNotificationPermission() {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }

  function notifyNewOrder(order) {
    if (!order) return;
    if (window.soundFx) window.soundFx.playChime();
    const label = order.order_number ? `#${order.order_number}` : `Order #${order.id}`;
    const itemSummary = Array.isArray(order.items) && order.items.length > 0
      ? order.items.map(it => `${it.quantity}x ${it.item_name || it.name}`).join(', ')
      : '';
    const msg = `🔔 NEW ORDER: ${label} (${order.customer_name || 'Customer'}) - ₹${Math.round(Number(order.total) || 0)}`;
    window.showToast(msg, 'success', 8000);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('🔔 New Food Order Received!', {
          body: `${order.customer_name || 'Customer'} • ₹${Math.round(Number(order.total) || 0)}${itemSummary ? '\n' + itemSummary : ''}`,
          tag: `order-${order.id}`
        });
      } catch (e) {}
    }
  }

  function startOrderPolling() {
    if (staffState.orderPollTimer) return;
    staffState.orderPollTimer = setInterval(() => {
      if (staffState.token) {
        fetchOrders();
      }
    }, 10000);
  }

  function stopOrderPolling() {
    if (staffState.orderPollTimer) {
      clearInterval(staffState.orderPollTimer);
      staffState.orderPollTimer = null;
    }
  }

  function renderStaffHeader() {
    if (staffState.user) {
      if (staffEls.staffUserDisplayName) staffEls.staffUserDisplayName.textContent = staffState.user.displayName || staffState.user.username;
      if (staffEls.staffRoleBadge) staffEls.staffRoleBadge.textContent = staffState.user.role === 'admin' ? 'Supervisor / Admin' : 'Counter Staff';
    }
    const btnSignOutHeader = document.getElementById('btnHeaderSignOut');
    if (btnSignOutHeader) btnSignOutHeader.style.display = 'inline-flex';
  }

  function showLoginModal() {
    if (staffEls.staffLoginModal) {
      staffEls.staffLoginModal.classList.add('open');
      if (staffEls.staffUsernameInput) staffEls.staffUsernameInput.focus();
    }
  }

  function hideLoginModal() {
    if (staffEls.staffLoginModal) staffEls.staffLoginModal.classList.remove('open');
    if (staffEls.staffLoginError) staffEls.staffLoginError.style.display = 'none';
  }

  // Handle staff login (supports sigma / 123123123 demo)
  async function handleStaffLogin(e) {
    e.preventDefault();
    const username = staffEls.staffUsernameInput ? staffEls.staffUsernameInput.value.trim() : '';
    const password = staffEls.staffPasswordInput ? staffEls.staffPasswordInput.value : '';

    if (!username || !password) {
      showStaffError('Please enter username and password');
      return;
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const json = await res.json();

      if (res.status === 200 && json.success) {
        staffState.token = json.token;
        staffState.user = json.user;
        localStorage.setItem('fc_staff_token', json.token);
        localStorage.setItem('fc_staff_user', JSON.stringify(json.user));

        hideLoginModal();
        renderStaffHeader();
        if (window.soundFx) window.soundFx.init();
        requestBrowserNotificationPermission();
        window.showToast(`Welcome back, ${json.user.displayName}!`, 'success');
        loadStaffData();
        startOrderPolling();
      } else {
        showStaffError(json.error || 'Invalid credentials');
      }
    } catch (err) {
      showStaffError('Login connection error. Please try again.');
    }
  }

  function showStaffError(msg) {
    if (staffEls.staffLoginError) {
      staffEls.staffLoginError.textContent = msg;
      staffEls.staffLoginError.style.display = 'block';
    }
  }

  function logout(userInitiated = true) {
    stopOrderPolling();
    staffState.token = null;
    staffState.user = null;
    localStorage.removeItem('fc_staff_token');
    localStorage.removeItem('fc_staff_user');

    fetch('/api/auth/logout', { method: 'POST' }).catch(() => { });

    const btnSignOutHeader = document.getElementById('btnHeaderSignOut');
    if (btnSignOutHeader) btnSignOutHeader.style.display = 'none';

    if (userInitiated) {
      window.showToast('Signed out of staff terminal.', 'info');
      if (window.customerApp && window.customerApp.switchView) {
        window.customerApp.switchView('menu');
      }
    }
    showLoginModal();
  }

  // Switch Sub-tabs in Staff Terminal
  function switchSubTab(subTabName) {
    staffState.activeSubTab = subTabName;

    // Reset subtab buttons
    const tabs = [
      { id: 'orders', btn: staffEls.subtabOrders, panel: staffEls.panelOrders },
      { id: 'addDish', btn: staffEls.subtabAddDish, panel: staffEls.panelAddDish },
      { id: 'priceSettings', btn: staffEls.subtabPriceSettings, panel: staffEls.panelPriceSettings },
      { id: 'stockAvailability', btn: staffEls.subtabStockAvailability, panel: staffEls.panelStockAvailability },
      { id: 'outOfStock', btn: staffEls.subtabOutOfStock, panel: staffEls.panelOutOfStock },
      { id: 'profitLoss', btn: staffEls.subtabProfitLoss, panel: staffEls.panelProfitLoss },
      { id: 'logs', btn: staffEls.subtabLogs, panel: staffEls.panelLogs }
    ];

    for (const t of tabs) {
      if (t.btn) t.btn.classList.toggle('active', t.id === subTabName);
      if (t.panel) t.panel.style.display = t.id === subTabName ? 'block' : 'none';
    }

    if (subTabName === 'orders') fetchOrders();
    else if (subTabName === 'priceSettings') fetchMenuForStaff();
    else if (subTabName === 'stockAvailability' || subTabName === 'outOfStock') fetchInventory();
    else if (subTabName === 'profitLoss') fetchProfitReports();
    else if (subTabName === 'logs') fetchLogs();
  }

  async function loadStaffData() {
    await Promise.all([fetchOrders(), fetchMenuForStaff(), fetchInventory()]);
  }

  // ========================================================
  // 1. ORDERS SECTION
  // ========================================================
  async function fetchOrders() {
    if (!staffState.token) return;
    try {
      let url = '/api/staff/orders?';
      if (staffState.orderFilterStatus !== 'ALL') {
        url += `status=${staffState.orderFilterStatus}&`;
      }
      if (staffState.orderSearchQuery.trim()) {
        url += `search=${encodeURIComponent(staffState.orderSearchQuery.trim())}&`;
      }

      const res = await fetch(url, { headers: getAuthHeaders() });
      if (res.status === 401) { logout(); return; }

      const json = await res.json();
      staffState.orders = json.data || [];

      if (!staffState.hasLoadedOrdersOnce) {
        staffState.orders.forEach(o => staffState.knownOrderIds.add(o.id));
        staffState.hasLoadedOrdersOnce = true;
      } else {
        for (const o of staffState.orders) {
          if (!staffState.knownOrderIds.has(o.id)) {
            staffState.knownOrderIds.add(o.id);
            if (o.status === 'NEW') {
              notifyNewOrder(o);
            }
          }
        }
      }

      renderOrders();

      const newOrders = staffState.orders.filter(o => o.status === 'NEW').length;
      if (staffEls.subtabOrdersCount) {
        staffEls.subtabOrdersCount.textContent = newOrders;
        staffEls.subtabOrdersCount.style.display = newOrders > 0 ? 'inline-block' : 'none';
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    }
  }

  function renderOrders() {
    if (!staffEls.staffOrdersGrid) return;

    if (staffState.orders.length === 0) {
      staffEls.staffOrdersGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; color: #64748b; background: white; border-radius: var(--radius-lg); border: 1px solid var(--border);">
          <div style="font-size: 3rem; margin-bottom: 0.5rem;">📋</div>
          <h3>No orders match this filter</h3>
          <p style="font-size: 0.88rem; margin-top: 0.25rem;">New incoming orders will appear here automatically in real time.</p>
        </div>
      `;
      return;
    }

    staffEls.staffOrdersGrid.innerHTML = staffState.orders.map(order => {
      const isNew = order.status === 'NEW';
      const istTime = formatIST(order.created_at);

      const itemsListHtml = (order.items || []).map(it => `
        <div class="order-item-line">
          <span><strong style="color: var(--primary);">${it.quantity}x</strong> ${it.item_name}</span>
          <span style="color: #64748b;">${formatCurrency(it.subtotal)}</span>
        </div>
      `).join('');

      let actionButtonsHtml = '';
      const isPaid = order.payment_status === 'PAID';
      const paymentBadge = isPaid
        ? `<span class="order-status-pill PAID" style="background:#dcfce7; color:#15803d; border:1px solid #86efac; font-weight:800; padding:2px 8px; border-radius:12px; font-size:0.75rem;">PAID</span>`
        : `<span class="order-status-pill UNPAID" style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; font-weight:800; padding:2px 8px; border-radius:12px; font-size:0.75rem;">PAYMENT PENDING</span>`;

      if (order.status === 'NEW') {
        actionButtonsHtml = `
          <button class="action-btn action-btn-prep" onclick="window.staffApp.updateStatus(${order.id}, 'ACCEPTED')">
            Accept Order
          </button>
          <button class="action-btn action-btn-cancel" onclick="window.staffApp.promptCancelOrder(${order.id})" title="Cancel Order">
            Cancel
          </button>
        `;
      } else if (order.status === 'ACCEPTED') {
        actionButtonsHtml = `
          ${!isPaid ? `
            <button class="action-btn" style="background: #16a34a; color: white;" onclick="window.staffApp.markPaid(${order.id})">
              Mark Paid
            </button>
          ` : ''}
          <button class="action-btn action-btn-done" onclick="window.staffApp.updateStatus(${order.id}, 'COMPLETED')">
            Completed
          </button>
          <button class="action-btn action-btn-cancel" onclick="window.staffApp.promptCancelOrder(${order.id})" title="Cancel Order">
            Cancel
          </button>
        `;
      } else if (order.status === 'COMPLETED') {
        actionButtonsHtml = `
          ${!isPaid ? `
            <button class="action-btn" style="background: #16a34a; color: white;" onclick="window.staffApp.markPaid(${order.id})">
              Mark Paid
            </button>
          ` : `<span style="font-size: 0.8rem; color: #059669; font-weight: 700;">✓ Completed & Paid</span>`}
        `;
      } else if (order.status === 'CANCELLED') {
        actionButtonsHtml = `<span style="font-size: 0.8rem; color: #dc2626; font-weight: 700;">✕ Cancelled (Stock Restored)</span>`;
      } else {
        // Fallback for any legacy status like PREPARING or READY
        actionButtonsHtml = `
          ${!isPaid ? `
            <button class="action-btn" style="background: #16a34a; color: white;" onclick="window.staffApp.markPaid(${order.id})">
              Mark Paid
            </button>
          ` : ''}
          <button class="action-btn action-btn-done" onclick="window.staffApp.updateStatus(${order.id}, 'COMPLETED')">
            Completed
          </button>
          <button class="action-btn action-btn-cancel" onclick="window.staffApp.promptCancelOrder(${order.id})" title="Cancel Order">
            Cancel
          </button>
        `;
      }

      return `
        <div class="counter-order-card ${isNew ? 'new-order' : ''}" id="order-card-${order.id}">
          <div class="order-card-header">
            <span class="order-num-pill">${order.order_number}</span>
            <div style="display:flex; gap:0.35rem; align-items:center;">
              ${paymentBadge}
              <span class="order-status-pill ${order.status}">${order.status.replace(/_/g, ' ')}</span>
            </div>
          </div>
          <div class="customer-info-box">
            <span class="customer-name">${order.customer_name}</span> • 📞 ${order.customer_phone}
            <div style="font-size: 0.75rem; margin-top: 0.15rem; color: #94a3b8;">${istTime.full}</div>
          </div>
          ${order.notes ? `<div class="order-notes-box"><strong>Note:</strong> ${order.notes}</div>` : ''}
          <div class="order-items-scroll">
            ${itemsListHtml}
          </div>
          <div class="order-card-footer">
            <span style="font-weight: 800; font-size: 1.05rem;">Total:</span>
            <span style="color: var(--primary); font-size: 1.15rem; font-weight: 900;">${formatCurrency(order.total)}</span>
          </div>
          <div class="card-btn-group">
            ${actionButtonsHtml}
          </div>
        </div>
      `;
    }).join('');
  }

  async function updateStatus(orderId, newStatus, reason = '', paymentStatus = null) {
    try {
      const res = await fetch(`/api/staff/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus, reason, payment_status: paymentStatus })
      });
      if (res.status === 401) { logout(); return; }

      const json = await res.json();
      if (res.status === 200 && json.success) {
        window.showToast(`Order status updated to ${newStatus.replace(/_/g, ' ')}`, 'success');
        fetchOrders();
        fetchInventory();
      } else {
        window.showToast(json.error || 'Failed to update order status', 'error');
      }
    } catch (e) {
      window.showToast('Network error updating order status', 'error');
    }
  }

  async function markPaid(orderId) {
    try {
      const res = await fetch(`/api/staff/orders/${orderId}/paid`, {
        method: 'PATCH',
        headers: getAuthHeaders()
      });
      if (res.status === 401) { logout(); return; }

      const json = await res.json();
      if (res.status === 200 && json.success) {
        window.showToast('Order marked as PAID', 'success');
        fetchOrders();
      } else {
        window.showToast(json.error || 'Failed to mark as paid', 'error');
      }
    } catch (e) {
      window.showToast('Network error marking order as paid', 'error');
    }
  }

  function promptCancelOrder(orderId) {
    staffState.selectedCancelOrderId = orderId;
    if (staffEls.cancelReasonInput) staffEls.cancelReasonInput.value = '';
    if (staffEls.cancelModal) staffEls.cancelModal.classList.add('open');
  }

  async function handleConfirmCancel() {
    if (!staffState.selectedCancelOrderId) return;
    const reason = staffEls.cancelReasonInput ? staffEls.cancelReasonInput.value.trim() : '';
    await updateStatus(staffState.selectedCancelOrderId, 'CANCELLED', reason || 'Cancelled by staff');
    if (staffEls.cancelModal) staffEls.cancelModal.classList.remove('open');
    staffState.selectedCancelOrderId = null;
  }

  // ========================================================
  // 2. ADD NEW DISHES SECTION
  // ========================================================
  function setupAddDishForm() {
    // Auto calculate Total = Expenditure + Profit
    function calcTotal() {
      const exp = parseFloat(staffEls.newDishExpenditure.value) || 0;
      const prof = parseFloat(staffEls.newDishProfit.value) || 0;
      if (staffEls.newDishPrice) {
        staffEls.newDishPrice.value = (exp + prof) > 0 ? (exp + prof) : '';
      }
    }

    if (staffEls.newDishExpenditure) staffEls.newDishExpenditure.addEventListener('input', calcTotal);
    if (staffEls.newDishProfit) staffEls.newDishProfit.addEventListener('input', calcTotal);

    // Image upload trigger
    if (staffEls.btnTriggerUpload && staffEls.newDishFileInput) {
      staffEls.btnTriggerUpload.addEventListener('click', () => staffEls.newDishFileInput.click());
      staffEls.newDishFileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (evt) => {
          const dataUrl = evt.target.result;
          if (staffEls.newDishImagePreview) {
            staffEls.newDishImagePreview.innerHTML = `<img src="${dataUrl}" alt="Preview">`;
          }

          // Upload to backend
          try {
            const res = await fetch('/api/staff/upload-image', {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({ filename: file.name, dataUrl })
            });
            const json = await res.json();
            if (res.status === 201 && json.imageUrl) {
              staffEls.newDishImageUrl.value = json.imageUrl;
              window.showToast('Image uploaded successfully!', 'success');
            }
          } catch (uploadErr) {
            console.error('Upload error:', uploadErr);
          }
        };
        reader.readAsDataURL(file);
      });
    }

    // Submit Add Dish
    if (staffEls.addNewDishForm) {
      staffEls.addNewDishForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = staffEls.newDishName.value.trim();
        const description = staffEls.newDishDesc.value.trim();
        const expenditure = parseFloat(staffEls.newDishExpenditure.value) || 0;
        const profit = parseFloat(staffEls.newDishProfit.value) || 0;
        const price = parseFloat(staffEls.newDishPrice.value) || (expenditure + profit);
        const stock = parseInt(staffEls.newDishStock.value, 10) || 0;
        const image_url = staffEls.newDishImageUrl.value || '/images/food-placeholder.svg';

        // Get checked slots
        const selectedSlots = [];
        document.querySelectorAll('input[name="dishSlots"]:checked').forEach(cb => selectedSlots.push(cb.value));
        if (selectedSlots.length === 0) selectedSlots.push('breakfast');

        const catMap = { 'breakfast': 1, 'afternoon': 2, 'snacks': 3, 'dinner': 4 };
        const category_id = catMap[selectedSlots[0]] || 1;

        try {
          const res = await fetch('/api/staff/menu', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              name,
              description,
              expenditure,
              profit,
              price,
              stock,
              image_url,
              category_id,
              slots: selectedSlots
            })
          });

          const json = await res.json();
          if (res.status === 201 && json.success) {
            window.showToast(`🎉 "${name}" added to menu successfully!`, 'success');
            staffEls.addNewDishForm.reset();
            staffEls.newDishImageUrl.value = '/images/food-placeholder.svg';
            if (staffEls.newDishImagePreview) {
              staffEls.newDishImagePreview.innerHTML = `<span style="font-size: 1.5rem; color: #94a3b8;">📷</span>`;
            }

            // Immediately refresh all views
            fetchMenuForStaff();
            fetchInventory();
            switchSubTab('priceSettings');
          } else {
            window.showToast(json.error || 'Failed to add dish', 'error');
          }
        } catch (err) {
          window.showToast('Network error adding dish', 'error');
        }
      });
    }
  }

  // ========================================================
  // 3. MENU PRICE SETTINGS (Expenditure + Profit = Total)
  // ========================================================
  async function fetchMenuForStaff() {
    try {
      const res = await fetch('/api/menu');
      const json = await res.json();
      staffState.menuItems = json.data || [];
      renderPriceSettings();
    } catch (e) {
      console.error('Failed to fetch menu items for staff:', e);
    }
  }

  function renderPriceSettings() {
    if (!staffEls.priceSettingsTableBody) return;

    let items = staffState.menuItems;
    if (staffState.priceSearchQuery.trim()) {
      const q = staffState.priceSearchQuery.toLowerCase().trim();
      items = items.filter(it => it.name.toLowerCase().includes(q));
    }

    if (items.length === 0) {
      staffEls.priceSettingsTableBody.innerHTML = `
        <tr><td colspan="7" style="text-align: center; padding: 2rem; color: #64748b;">No dishes found matching search</td></tr>
      `;
      return;
    }

    staffEls.priceSettingsTableBody.innerHTML = items.map(item => {
      const exp = item.expenditure || 0;
      const prof = item.profit || 0;
      const total = item.price !== null ? item.price : (exp + prof);
      const isPending = item.price === null || item.price === undefined;
      const slotsStr = formatSlots(item);
      const stockVal = Number(item.stock) || 0;
      const stockAlertText = stockVal === 0
        ? '<span style="color: #dc2626; font-weight: 700;">Out of stock (0)</span>'
        : (stockVal < 10
            ? `<span style="color: #d97706; font-weight: 700;">⚠️ Low Stock (${stockVal} left)</span>`
            : `${stockVal} in stock`);

      return `
        <tr data-item-id="${item.id}">
          <td>
            <strong>${item.name}</strong>
            <div style="font-size: 0.75rem; color: #64748b;">${stockAlertText}</div>
          </td>
          <td style="text-transform: capitalize; font-size: 0.85rem; color: #475569;">
            ${slotsStr}
          </td>
          <!-- 1. EXPENDITURE -->
          <td>
            <div class="price-input-box">
              <span>₹</span>
              <input type="number" min="0" step="1" id="exp-input-${item.id}"
                     value="${exp}"
                     onchange="window.staffApp.onPriceInputChange(${item.id})">
            </div>
          </td>
          <!-- 2. PROFIT -->
          <td>
            <div class="price-input-box">
              <span>₹</span>
              <input type="number" min="0" step="1" id="profit-input-${item.id}"
                     value="${prof}"
                     onchange="window.staffApp.onPriceInputChange(${item.id})">
            </div>
          </td>
          <!-- 3. TOTAL -->
          <td>
            <span class="price-total-badge" id="total-badge-${item.id}">
              ${isPending && total === 0 ? 'Price not set' : formatCurrency(total)}
            </span>
          </td>
          <!-- 4. STOCK (Separate Modify/Update Stock Column) -->
          <td>
            <div class="stock-adjust-group" style="display: flex; align-items: center; gap: 0.25rem; flex-wrap: nowrap;">
              <button type="button" class="quick-adj-btn" onclick="window.staffApp.adjustPriceStock(${item.id}, -1)" title="Decrease stock by 1">-1</button>
              <input type="number" class="stock-num-input" id="price-stock-input-${item.id}"
                     value="${stockVal}" min="0" step="1"
                     aria-label="Stock for ${item.name}"
                     onkeydown="if(event.key==='Enter'){event.preventDefault();window.staffApp.savePriceRowStock(${item.id});}">
              <button type="button" class="quick-adj-btn" onclick="window.staffApp.adjustPriceStock(${item.id}, 1)" title="Increase stock by 1">+1</button>
              <button type="button" class="nav-tab-btn" onclick="window.staffApp.savePriceRowStock(${item.id})" style="padding: 0.25rem 0.55rem; font-size: 0.75rem; background: #0f766e; color: white;" title="Update stock only">Update</button>
            </div>
          </td>
          <td>
            <div style="display: flex; gap: 0.35rem;">
              <button class="nav-tab-btn" onclick="window.staffApp.saveItemPrice(${item.id})" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; background: var(--primary); color: white;">
                Save
              </button>
              <button class="nav-tab-btn" onclick="window.staffApp.deleteDishPrompt(${item.id}, '${item.name.replace(/'/g, "\\'")}')" style="padding: 0.35rem 0.5rem; font-size: 0.8rem; color: #dc2626; border-color: #fca5a5;" title="Delete Dish">
                🗑️
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function onPriceInputChange(itemId) {
    const expInput = document.getElementById(`exp-input-${itemId}`);
    const profInput = document.getElementById(`profit-input-${itemId}`);
    const totalBadge = document.getElementById(`total-badge-${itemId}`);
    if (!expInput || !profInput || !totalBadge) return;

    const exp = parseFloat(expInput.value) || 0;
    const prof = parseFloat(profInput.value) || 0;
    const total = exp + prof;
    totalBadge.textContent = formatCurrency(total);
  }

  async function saveItemPrice(itemId) {
    const expInput = document.getElementById(`exp-input-${itemId}`);
    const profInput = document.getElementById(`profit-input-${itemId}`);
    if (!expInput || !profInput) return;

    const expenditure = parseFloat(expInput.value) || 0;
    const profit = parseFloat(profInput.value) || 0;
    const price = expenditure + profit;

    try {
      const res = await fetch(`/api/staff/menu/${itemId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ expenditure, profit, price })
      });
      if (res.status === 401) { logout(); return; }
      const json = await res.json();
      if (res.status === 200 && json.success) {
        window.showToast(`Saved price for "${json.data.name}": ₹${price} (Expenditure: ₹${expenditure}, Profit: ₹${profit})`, 'success');
        fetchMenuForStaff();
        if (window.customerApp && window.customerApp.refreshMenu) {
          window.customerApp.refreshMenu();
        }
      } else {
        window.showToast(json.error || 'Failed to update price', 'error');
      }
    } catch (e) {
      window.showToast('Network error saving price', 'error');
    }
  }

  async function deleteDishPrompt(itemId, dishName) {
    if (!confirm(`Are you sure you want to remove "${dishName}" from the menu?`)) return;

    try {
      const res = await fetch(`/api/staff/menu/${itemId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.status === 401) { logout(); return; }
      const json = await res.json();
      if (res.status === 200 && json.success) {
        window.showToast(`"${dishName}" removed successfully`, 'success');
        fetchMenuForStaff();
        fetchInventory();
        if (window.customerApp && window.customerApp.refreshMenu) {
          window.customerApp.refreshMenu();
        }
      } else {
        window.showToast(json.error || 'Failed to delete dish', 'error');
      }
    } catch (e) {
      window.showToast('Network error deleting dish', 'error');
    }
  }

  // ========================================================
  // 4. STOCK AVAILABILITY SECTION & LOW STOCK ALERTS
  // ========================================================
  async function fetchInventory() {
    if (!staffState.token) return;
    try {
      const res = await fetch('/api/staff/inventory', { headers: getAuthHeaders() });
      if (res.status === 401) { logout(); return; }
      const json = await res.json();
      staffState.inventory = json.data;
      renderStockAvailability();
      renderOutOfStock();
    } catch (err) {
      console.error('Failed to fetch inventory:', err);
    }
  }

  function renderGlobalLowStockNotification(items) {
    const lowItems = (items || []).filter(it => Number(it.stock) < 10);

    if (staffEls.staffGlobalLowStockBanner && staffEls.staffGlobalLowStockList) {
      if (lowItems.length === 0) {
        staffEls.staffGlobalLowStockBanner.style.display = 'none';
        staffEls.staffGlobalLowStockList.innerHTML = '';
      } else {
        staffEls.staffGlobalLowStockBanner.style.display = 'block';
        staffEls.staffGlobalLowStockList.innerHTML = lowItems.map(it => {
          const isZero = Number(it.stock) <= 0;
          return `
            <button type="button" class="low-stock-pill" onclick="window.staffApp.focusStockItem(${it.id})" style="cursor: pointer; ${isZero ? 'background:#fee2e2;color:#b91c1c;border-color:#fca5a5;' : ''}" title="Click to update stock for ${it.name}">
              ${isZero ? '🚫' : '⚠️'} <strong>${it.name}</strong> – ${isZero ? 'Out of Stock (0)' : `${it.stock} left`}
            </button>
          `;
        }).join('');
      }
    }

    // Notify staff once per change when any product stock is below 10
    const alertKey = lowItems.map(it => `${it.id}:${it.stock}`).join('|');
    if (lowItems.length > 0 && staffState.lastLowStockAlertKey !== alertKey) {
      staffState.lastLowStockAlertKey = alertKey;
      const preview = lowItems.slice(0, 3).map(it => `${it.name} (${it.stock})`).join(', ');
      const extra = lowItems.length > 3 ? ` +${lowItems.length - 3} more` : '';
      window.showToast(`⚠️ Low Stock Alert (<10): ${preview}${extra}`, 'error', 6000);
    } else if (lowItems.length === 0) {
      staffState.lastLowStockAlertKey = '';
    }
  }

  function renderStockAvailability() {
    if (!staffState.inventory) return;

    const items = staffState.inventory.items || [];
    renderGlobalLowStockNotification(items);

    // 1. Low-stock alerts: below 10 portions (dish name + remaining quantity)
    const lowStockItems = items.filter(it => it.stock > 0 && it.stock < 10);
    if (staffEls.lowStockItemsList) {
      if (lowStockItems.length === 0) {
        staffEls.lowStockItemsList.innerHTML = `<span style="font-size: 0.85rem; color: #047857;">✓ All stock levels are sufficient (no items below 10).</span>`;
      } else {
        staffEls.lowStockItemsList.innerHTML = lowStockItems.map(it => `
          <button type="button" class="low-stock-pill" onclick="window.staffApp.focusStockItem(${it.id})" style="cursor: pointer;" title="Click to update stock for ${it.name}">
            ⚠️ <strong>${it.name}</strong> – ${it.stock} available
          </button>
        `).join('');
      }
    }

    // 2. Render Stock Availability Table with instant search
    if (!staffEls.stockAvailabilityTableBody) return;

    let displayItems = items;
    if (staffState.stockSearchQuery.trim()) {
      const q = staffState.stockSearchQuery.toLowerCase().trim();
      displayItems = displayItems.filter(it => it.name.toLowerCase().includes(q));
    }

    if (displayItems.length === 0) {
      staffEls.stockAvailabilityTableBody.innerHTML = `
        <tr><td colspan="6" style="text-align: center; padding: 2rem; color: #64748b;">No dishes match search</td></tr>
      `;
      return;
    }

    staffEls.stockAvailabilityTableBody.innerHTML = displayItems.map(item => {
      let statusBadge = '';
      if (item.stock === 0 || item.is_available === 0) {
        statusBadge = `<span class="stock-tag out-of-stock">Sold Out (0)</span>`;
      } else if (item.stock < 10) {
        statusBadge = `<span class="stock-tag low-stock">Low Stock (${item.stock})</span>`;
      } else {
        statusBadge = `<span class="stock-tag in-stock">Good (${item.stock})</span>`;
      }

      const slotsStr = formatSlots(item);

      return `
        <tr>
          <td>
            <strong>${item.name}</strong>
            <div style="font-size: 0.75rem; color: #64748b;">ID #${item.id}</div>
          </td>
          <td style="text-transform: capitalize; font-size: 0.82rem; color: #475569;">${slotsStr}</td>
          <td style="font-weight: 700;">${formatCurrency(item.price)}</td>
          <td>${statusBadge}</td>
          <td>
            <div class="stock-adjust-group">
              <button class="quick-adj-btn" onclick="window.staffApp.adjustStock(${item.id}, -5)">-5</button>
              <button class="quick-adj-btn" onclick="window.staffApp.adjustStock(${item.id}, -1)">-1</button>
              <input type="number" class="stock-num-input" id="stock-input-${item.id}" value="${item.stock}" min="0" step="1" aria-label="Stock for ${item.name}" onkeydown="if(event.key==='Enter'){event.preventDefault();window.staffApp.saveItemStock(${item.id});}">
              <button class="quick-adj-btn" onclick="window.staffApp.adjustStock(${item.id}, 1)">+1</button>
              <button class="quick-adj-btn" onclick="window.staffApp.adjustStock(${item.id}, 5)">+5</button>
              <button class="nav-tab-btn" onclick="window.staffApp.saveItemStock(${item.id})" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; background: var(--primary); color: white;" title="Save stock changes">Save</button>
            </div>
          </td>
          <td>
            <button class="avail-toggle-btn ${item.is_available ? 'in' : 'out'}" onclick="window.staffApp.toggleAvailability(${item.id}, ${item.is_available ? 0 : 1})">
              ${item.is_available ? '✓ Active' : '✕ Paused'}
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ========================================================
  // 5. OUT OF STOCK SECTION
  // ========================================================
  function renderOutOfStock() {
    if (!staffState.inventory || !staffEls.outOfStockListContainer) return;

    const items = staffState.inventory.items || [];
    let outItems = items.filter(it => it.stock === 0 || it.is_available === 0);

    if (staffState.outOfStockSearchQuery.trim()) {
      const q = staffState.outOfStockSearchQuery.toLowerCase().trim();
      outItems = outItems.filter(it => it.name.toLowerCase().includes(q));
    }

    if (outItems.length === 0) {
      staffEls.outOfStockListContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: #047857; background: #ecfdf5; border-radius: var(--radius-lg); border: 1px solid #a7f3d0;">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🎉</div>
          <h4>No Out of Stock Dishes!</h4>
          <p style="font-size: 0.88rem; margin-top: 0.25rem;">Every dish on the South Indian menu currently has active stock available.</p>
        </div>
      `;
      return;
    }

    staffEls.outOfStockListContainer.innerHTML = outItems.map(item => `
      <div class="out-stock-card">
        <img class="out-stock-thumb" src="${item.image_url || '/images/food-placeholder.svg'}" onerror="this.onerror=null;this.src='/images/food-placeholder.svg';" alt="${item.name}">
        <div style="flex: 1;">
          <h4 style="font-size: 0.95rem; font-weight: 800; color: #1e293b;">${item.name}</h4>
          <div style="font-size: 0.8rem; color: #dc2626; font-weight: 700;">Remaining: ${item.stock} portions</div>
          <div style="font-size: 0.75rem; color: #64748b;">Selling Price: ${formatCurrency(item.price)}</div>
        </div>
        <div>
          <button class="nav-tab-btn" onclick="window.staffApp.adjustStock(${item.id}, 10)" style="padding: 0.4rem 0.75rem; font-size: 0.8rem; background: var(--primary); color: white;">
            + Restock 10
          </button>
        </div>
      </div>
    `).join('');
  }

  function findItemInCache(itemId) {
    if (staffState.inventory && Array.isArray(staffState.inventory.items)) {
      const invItem = staffState.inventory.items.find(it => it.id === itemId);
      if (invItem) return invItem;
    }
    if (Array.isArray(staffState.menuItems)) {
      return staffState.menuItems.find(it => it.id === itemId) || null;
    }
    return null;
  }

  function openAllStock() {
    staffState.stockSearchQuery = '';
    if (staffEls.stockSearchInput) staffEls.stockSearchInput.value = '';
    switchSubTab('stockAvailability');
  }

  function focusStockItem(itemId) {
    openAllStock();
    setTimeout(() => {
      const input = document.getElementById(`stock-input-${itemId}`);
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
        input.select();
      }
    }, 120);
  }

  async function adjustStock(itemId, delta) {
    const input = document.getElementById(`stock-input-${itemId}`);
    const cached = findItemInCache(itemId);
    const parsedInput = input ? parseInt(input.value, 10) : NaN;
    const currentVal = Number.isFinite(parsedInput) ? parsedInput : (cached ? Number(cached.stock) || 0 : 0);
    const newVal = Math.max(0, currentVal + delta);
    if (input) input.value = newVal;
    await updateItemStockOnServer(itemId, { stock: newVal, is_available: newVal > 0 ? 1 : 0 });
  }

  async function adjustPriceStock(itemId, delta) {
    const input = document.getElementById(`price-stock-input-${itemId}`);
    const cached = findItemInCache(itemId);
    const parsedInput = input ? parseInt(input.value, 10) : NaN;
    const currentVal = Number.isFinite(parsedInput) ? parsedInput : (cached ? Number(cached.stock) || 0 : 0);
    const newVal = Math.max(0, currentVal + delta);
    if (input) input.value = newVal;
    await updateItemStockOnServer(itemId, { stock: newVal, is_available: newVal > 0 ? 1 : 0 });
  }

  async function savePriceRowStock(itemId) {
    const input = document.getElementById(`price-stock-input-${itemId}`);
    const parsed = parseInt(input ? input.value : '', 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      window.showToast('Please enter a valid non-negative stock quantity', 'error');
      return;
    }
    await updateItemStockOnServer(itemId, { stock: parsed, is_available: parsed > 0 ? 1 : 0 });
  }

  async function saveItemStock(itemId) {
    const input = document.getElementById(`stock-input-${itemId}`);
    const parsed = parseInt(input ? input.value : '', 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      window.showToast('Please enter a valid non-negative stock quantity', 'error');
      renderStockAvailability();
      return;
    }
    await updateItemStockOnServer(itemId, { stock: parsed, is_available: parsed > 0 ? 1 : 0 });
  }

  async function setStockDirect(itemId, val) {
    const parsed = parseInt(val, 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      window.showToast('Please enter a valid non-negative stock quantity', 'error');
      renderStockAvailability();
      return;
    }
    const input = document.getElementById(`stock-input-${itemId}`);
    if (input) input.value = parsed;
    await updateItemStockOnServer(itemId, { stock: parsed, is_available: parsed > 0 ? 1 : 0 });
  }

  async function toggleAvailability(itemId, newAvail) {
    await updateItemStockOnServer(itemId, { is_available: newAvail });
  }

  async function updateItemStockOnServer(itemId, payload) {
    try {
      const res = await fetch(`/api/staff/inventory/${itemId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.status === 401) { logout(); return; }
      const json = await res.json();
      if (res.status === 200 && json.success) {
        window.showToast(`Updated "${json.data.name}" stock to ${json.data.stock}`, 'success', 2500);
        // Immediately reflect updated item in local inventory & menu caches
        if (staffState.inventory && Array.isArray(staffState.inventory.items)) {
          const idx = staffState.inventory.items.findIndex(it => it.id === json.data.id);
          if (idx !== -1) {
            staffState.inventory.items[idx] = json.data;
          }
        }
        if (Array.isArray(staffState.menuItems)) {
          const mIdx = staffState.menuItems.findIndex(it => it.id === json.data.id);
          if (mIdx !== -1) {
            staffState.menuItems[mIdx] = { ...staffState.menuItems[mIdx], ...json.data };
          }
        }
        renderStockAvailability();
        renderOutOfStock();
        renderPriceSettings();
        await fetchInventory();
        fetchMenuForStaff();
        if (window.customerApp && window.customerApp.refreshMenu) {
          window.customerApp.refreshMenu();
        }
      } else {
        const errorMsg = (json && (json.error || json.message)) || `Failed to update stock (HTTP ${res.status})`;
        window.showToast(errorMsg, 'error', 5000);
        await fetchInventory();
      }
    } catch (e) {
      window.showToast('Network error updating stock. Please try again.', 'error', 5000);
      await fetchInventory();
    }
  }

  // ========================================================
  // 6. PROFIT AND LOSS DASHBOARD
  // ========================================================
  async function fetchProfitReports() {
    if (!staffState.token) return;
    try {
      const date = staffState.selectedPnlDate;
      const res = await fetch(`/api/staff/reports/profit?date=${date}`, { headers: getAuthHeaders() });
      if (res.status === 401) { logout(); return; }
      const json = await res.json();
      staffState.pnlData = json.data;
      renderProfitLoss();
    } catch (err) {
      console.error('Failed to fetch profit reports:', err);
    }
  }

  function renderProfitLoss() {
    if (!staffState.pnlData) return;
    const { daily, monthly, selectedDate, selectedMonth } = staffState.pnlData;

    // Daily labels and metrics
    if (staffEls.pnlDailyDateLabel) staffEls.pnlDailyDateLabel.textContent = selectedDate;
    if (staffEls.pnlDailyRevenue) staffEls.pnlDailyRevenue.textContent = formatCurrency(daily.totalRevenue);
    if (staffEls.pnlDailyExpenditure) staffEls.pnlDailyExpenditure.textContent = formatCurrency(daily.totalMenuExpenditure + daily.recordedExpenses);
    if (staffEls.pnlDailyProfit) staffEls.pnlDailyProfit.textContent = formatCurrency(daily.totalProfit - daily.recordedExpenses);
    if (staffEls.pnlDailyOrders) staffEls.pnlDailyOrders.textContent = daily.orderCount;

    // Monthly metrics
    if (staffEls.pnlMonthLabel) staffEls.pnlMonthLabel.textContent = selectedMonth;
    if (staffEls.pnlMonthlyRevenue) staffEls.pnlMonthlyRevenue.textContent = formatCurrency(monthly.totalRevenue);
    if (staffEls.pnlMonthlyExpenditure) staffEls.pnlMonthlyExpenditure.textContent = formatCurrency(monthly.totalMenuExpenditure + monthly.recordedExpenses);
    if (staffEls.pnlMonthlyProfit) staffEls.pnlMonthlyProfit.textContent = formatCurrency(monthly.totalProfit - monthly.recordedExpenses);
    if (staffEls.pnlMonthlyOrders) staffEls.pnlMonthlyOrders.textContent = monthly.orderCount;

    // Daily Orders list
    if (staffEls.pnlOrdersList) {
      if (!daily.orders || daily.orders.length === 0) {
        staffEls.pnlOrdersList.innerHTML = `<p style="font-size: 0.85rem; color: #64748b; padding: 1rem 0;">No completed orders for ${selectedDate}.</p>`;
      } else {
        staffEls.pnlOrdersList.innerHTML = daily.orders.map(o => `
          <div style="border-bottom: 1px solid #f1f5f9; padding: 0.5rem 0; font-size: 0.85rem; display: flex; justify-content: space-between;">
            <div>
              <strong>#${o.order_number}</strong> (${o.customer_name})<br>
              <span style="font-size: 0.75rem; color: #64748b;">${o.istTime}</span>
            </div>
            <div style="text-align: right;">
              <span style="color: var(--primary); font-weight: 700;">${formatCurrency(o.orderRevenue)}</span><br>
              <span style="font-size: 0.75rem; color: #059669;">Profit: ${formatCurrency(o.orderProfit)}</span>
            </div>
          </div>
        `).join('');
      }
    }

    // Daily Expenses list
    if (staffEls.pnlExpensesList) {
      if (!daily.expenses || daily.expenses.length === 0) {
        staffEls.pnlExpensesList.innerHTML = `<p style="font-size: 0.85rem; color: #64748b; padding: 1rem 0;">No expenses recorded for ${selectedDate}.</p>`;
      } else {
        staffEls.pnlExpensesList.innerHTML = daily.expenses.map(exp => `
          <div style="border-bottom: 1px solid #f1f5f9; padding: 0.5rem 0; font-size: 0.85rem; display: flex; justify-content: space-between;">
            <div>
              <strong>${exp.category}</strong>: ${exp.note || 'No note'}<br>
              <span style="font-size: 0.75rem; color: #64748b;">${exp.expense_time} by ${exp.created_by}</span>
            </div>
            <div style="text-align: right; color: #dc2626; font-weight: 700;">
              -${formatCurrency(exp.amount)}
            </div>
          </div>
        `).join('');
      }
    }
  }

  // Record Expense Form
  function setupExpenseModal() {
    if (staffEls.btnRecordExpenseModal && staffEls.expenseModal) {
      staffEls.btnRecordExpenseModal.addEventListener('click', () => {
        staffEls.expenseModal.classList.add('open');
      });
    }
    if (staffEls.closeExpenseModalBtn && staffEls.expenseModal) {
      staffEls.closeExpenseModalBtn.addEventListener('click', () => {
        staffEls.expenseModal.classList.remove('open');
      });
    }
    if (staffEls.btnCancelExpense && staffEls.expenseModal) {
      staffEls.btnCancelExpense.addEventListener('click', () => {
        staffEls.expenseModal.classList.remove('open');
      });
    }

    if (staffEls.recordExpenseForm) {
      staffEls.recordExpenseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const amount = parseFloat(staffEls.expenseAmount.value);
        const category = staffEls.expenseCategory.value;
        const note = staffEls.expenseNote.value.trim();

        if (isNaN(amount) || amount <= 0) {
          window.showToast('Please enter a valid expense amount', 'error');
          return;
        }

        try {
          const res = await fetch('/api/staff/expenses', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              amount,
              category,
              note,
              expense_date: staffState.selectedPnlDate
            })
          });
          const json = await res.json();
          if (res.status === 201 && json.success) {
            window.showToast(`Recorded expense of ₹${amount} (${category})`, 'success');
            staffEls.expenseModal.classList.remove('open');
            staffEls.recordExpenseForm.reset();
            fetchProfitReports();
          }
        } catch (err) {
          window.showToast('Network error saving expense', 'error');
        }
      });
    }
  }

  // ========================================================
  // 7. AUDIT LOGS
  // ========================================================
  async function fetchLogs() {
    if (!staffState.token) return;
    try {
      const res = await fetch('/api/staff/logs?limit=40', { headers: getAuthHeaders() });
      if (res.status === 401) { logout(); return; }
      const json = await res.json();
      staffState.logs = json.data || [];
      renderLogs();
    } catch (e) {
      console.error('Failed to fetch logs:', e);
    }
  }

  function renderLogs() {
    if (!staffEls.logsList) return;
    if (staffState.logs.length === 0) {
      staffEls.logsList.innerHTML = `<p style="padding: 2rem; text-align: center; color: #64748b;">No activity logs recorded yet.</p>`;
      return;
    }

    staffEls.logsList.innerHTML = staffState.logs.map(log => {
      const sign = log.change_amount > 0 ? `+${log.change_amount}` : `${log.change_amount}`;
      const changeColor = log.change_amount > 0 ? '#059669' : '#dc2626';
      const istTime = formatIST(log.created_at);

      return `
        <div class="audit-log-item">
          <div>
            <div>
              <strong>${log.item_name}</strong>
              <span class="audit-reason-badge ${log.reason}">${log.reason.replace(/_/g, ' ')}</span>
            </div>
            <div style="font-size: 0.78rem; color: #64748b; margin-top: 0.2rem;">
              ${log.order_number ? `Order #${log.order_number} • ` : ''}
              By: <em>${log.staff_username || 'system'}</em> • ${istTime.full}
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-weight: 800; font-size: 1rem; color: ${changeColor};">${sign}</div>
            <div style="font-size: 0.75rem; color: #64748b;">Stock: ${log.previous_stock} → ${log.new_stock}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ========================================================
  // EVENT LISTENERS & REAL-TIME SSE
  // ========================================================
  function setupStaffEventListeners() {
    if (staffEls.staffLoginForm) staffEls.staffLoginForm.addEventListener('submit', handleStaffLogin);
    if (staffEls.staffLogoutBtn) staffEls.staffLogoutBtn.addEventListener('click', () => logout(true));

    if (staffEls.staffQrBtn) {
      staffEls.staffQrBtn.addEventListener('click', () => {
        const qrModal = document.getElementById('qrModal');
        if (qrModal) qrModal.classList.add('open');
      });
    }

    const closeQrBtn = document.getElementById('closeQrModalBtn');
    if (closeQrBtn) {
      closeQrBtn.addEventListener('click', () => {
        const qrModal = document.getElementById('qrModal');
        if (qrModal) qrModal.classList.remove('open');
      });
    }

    const staffServerBtn = document.getElementById('staffServerBtn');
    if (staffServerBtn) {
      staffServerBtn.addEventListener('click', () => {
        const current = window.getApiBase ? window.getApiBase() : '';
        const next = prompt(
          'Enter backend Website URL to connect this Admin panel to (leave blank for same server):',
          current || window.location.origin
        );
        if (next === null) return;
        const cleaned = next.trim().replace(/\/+$/, '');
        if (window.setApiBase) {
          window.setApiBase(cleaned === window.location.origin ? '' : cleaned);
        }
        window.showToast('Server connection updated. Reloading...', 'success', 2000);
        setTimeout(() => window.location.reload(), 600);
      });
    }

    // Subtab button clicks
    if (staffEls.subtabOrders) staffEls.subtabOrders.addEventListener('click', () => switchSubTab('orders'));
    if (staffEls.subtabAddDish) staffEls.subtabAddDish.addEventListener('click', () => switchSubTab('addDish'));
    if (staffEls.subtabPriceSettings) staffEls.subtabPriceSettings.addEventListener('click', () => switchSubTab('priceSettings'));
    if (staffEls.subtabStockAvailability) staffEls.subtabStockAvailability.addEventListener('click', () => switchSubTab('stockAvailability'));
    if (staffEls.subtabOutOfStock) staffEls.subtabOutOfStock.addEventListener('click', () => switchSubTab('outOfStock'));
    if (staffEls.subtabProfitLoss) staffEls.subtabProfitLoss.addEventListener('click', () => switchSubTab('profitLoss'));
    if (staffEls.subtabLogs) staffEls.subtabLogs.addEventListener('click', () => switchSubTab('logs'));

    // Search bar in Menu Price Settings
    if (staffEls.priceSearchInput) {
      staffEls.priceSearchInput.addEventListener('input', (e) => {
        staffState.priceSearchQuery = e.target.value;
        renderPriceSettings();
      });
    }

    // Search bar in Stock Availability
    if (staffEls.stockSearchInput) {
      staffEls.stockSearchInput.addEventListener('input', (e) => {
        staffState.stockSearchQuery = e.target.value;
        renderStockAvailability();
      });
    }

    // Search bar in Out of Stock
    if (staffEls.outOfStockSearchInput) {
      staffEls.outOfStockSearchInput.addEventListener('input', (e) => {
        staffState.outOfStockSearchQuery = e.target.value;
        renderOutOfStock();
      });
    }

    // Order status filter pills
    if (staffEls.staffOrderStatusFilters) {
      staffEls.staffOrderStatusFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.dietary-pill');
        if (!pill) return;
        staffEls.staffOrderStatusFilters.querySelectorAll('.dietary-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        staffState.orderFilterStatus = pill.dataset.status;
        fetchOrders();
      });
    }

    // Order Search
    if (staffEls.staffOrderSearch) {
      staffEls.staffOrderSearch.addEventListener('input', (e) => {
        staffState.orderSearchQuery = e.target.value;
        fetchOrders();
      });
    }

    // P&L Date Filter
    if (staffEls.pnlDateFilter) {
      staffEls.pnlDateFilter.value = staffState.selectedPnlDate;
      staffEls.pnlDateFilter.addEventListener('change', (e) => {
        staffState.selectedPnlDate = e.target.value;
        fetchProfitReports();
      });
    }

    // Sound toggle
    if (staffEls.staffSoundBtn) {
      staffEls.staffSoundBtn.addEventListener('click', () => {
        if (window.soundFx) {
          const isEnabled = window.soundFx.toggle();
          staffEls.staffSoundBtn.textContent = isEnabled ? '🔔 Sound: ON' : '🔕 Sound: OFF';
          staffEls.staffSoundBtn.classList.toggle('active', isEnabled);
        }
      });
    }

    // Cancel modal actions
    if (staffEls.confirmCancelBtn) staffEls.confirmCancelBtn.addEventListener('click', handleConfirmCancel);
    if (staffEls.closeCancelModalBtn) {
      staffEls.closeCancelModalBtn.addEventListener('click', () => {
        if (staffEls.cancelModal) staffEls.cancelModal.classList.remove('open');
      });
    }

    setupAddDishForm();
    setupExpenseModal();
  }

  function setupSSEStaffListeners() {
    if (!window.sseService) return;

    window.sseService.on('order:new', (data) => {
      if (data && data.order && !staffState.knownOrderIds.has(data.order.id)) {
        staffState.knownOrderIds.add(data.order.id);
        notifyNewOrder(data.order);
      }
      fetchOrders();
      fetchInventory();
      if (staffState.activeSubTab === 'profitLoss') fetchProfitReports();
    });

    window.sseService.on('order:status', () => {
      fetchOrders();
      fetchInventory();
      if (staffState.activeSubTab === 'profitLoss') fetchProfitReports();
    });

    window.sseService.on('inventory:update', (data) => {
      if (data && data.items) {
        staffState.menuItems = data.items;
        if (staffState.activeSubTab === 'priceSettings') renderPriceSettings();
        fetchInventory();
      }
    });
  }

  // Global staffApp API
  window.staffApp = {
    updateStatus,
    markPaid,
    promptCancelOrder,
    adjustStock,
    adjustPriceStock,
    savePriceRowStock,
    setStockDirect,
    saveItemStock,
    toggleAvailability,
    onPriceInputChange,
    saveItemPrice,
    deleteDishPrompt,
    switchSubTab,
    openAllStock,
    focusStockItem,
    logout,
    onViewActive: () => {
      if (!staffState.token) {
        showLoginModal();
      } else {
        renderStaffHeader();
        requestBrowserNotificationPermission();
        loadStaffData();
        startOrderPolling();
      }
    }
  };

  document.addEventListener('DOMContentLoaded', init);
})();
