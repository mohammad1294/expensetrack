// ============================================
//  SPENDR — Expense Tracker App Logic
// ============================================

// ── AUTH ──────────────────────────────────────
const USERS = [
  { username: 'admin', password: '1234', display: 'Admin' },
  { username: 'demo',  password: 'demo', display: 'Demo User' }
];

let currentUser = JSON.parse(sessionStorage.getItem('spendr_user') || 'null');

function login() {
  const u = document.getElementById('login-username').value.trim();
  const p = document.getElementById('login-password').value.trim();
  const err = document.getElementById('login-error');
  const match = USERS.find(x => x.username === u && x.password === p);
  if (!match) {
    err.textContent = 'Invalid username or password.';
    document.getElementById('login-password').value = '';
    return;
  }
  err.textContent = '';
  currentUser = match;
  sessionStorage.setItem('spendr_user', JSON.stringify(match));
  showApp();
}

function logout() {
  currentUser = null;
  sessionStorage.removeItem('spendr_user');
  document.getElementById('app-page').classList.remove('active');
  document.getElementById('login-page').classList.add('active');
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
}

function showApp() {
  document.getElementById('login-page').classList.remove('active');
  document.getElementById('app-page').classList.add('active');

  const initial = (currentUser.display || currentUser.username).charAt(0).toUpperCase();
  document.getElementById('user-avatar').textContent = initial;
  document.getElementById('user-name').textContent = currentUser.display || currentUser.username;
  document.getElementById('greeting-name').textContent = (currentUser.display || currentUser.username).split(' ')[0];

  loadExpenses();
  renderAll();
  switchTab('dashboard');
}

// ── STORAGE ───────────────────────────────────
const STORAGE_KEY = () => `spendr_expenses_${currentUser.username}`;

function loadExpenses() {
  const raw = localStorage.getItem(STORAGE_KEY());
  expenses = raw ? JSON.parse(raw) : [];
}

function saveExpenses() {
  localStorage.setItem(STORAGE_KEY(), JSON.stringify(expenses));
}

// ── DATA ──────────────────────────────────────
let expenses = [];
let editingId = null;

const CATEGORY_META = {
  Food:          { emoji: '🍔', color: '#f5a623' },
  Transport:     { emoji: '🚗', color: '#52b8e0' },
  Shopping:      { emoji: '🛍',  color: '#c97bef' },
  Health:        { emoji: '💊', color: '#52c07a' },
  Entertainment: { emoji: '🎬', color: '#e05252' },
  Bills:         { emoji: '📃', color: '#e0a852' },
  Other:         { emoji: '📦', color: '#7b8ef5' },
};

// ── CHARTS ────────────────────────────────────
let lineChart = null, doughnutChart = null;
let lineChart2 = null, doughnutChart2 = null;

const CHART_DEFAULTS = {
  color: '#f0ece4',
  gridColor: 'rgba(255,255,255,0.05)',
  tooltipBg: '#1c1c21',
  fontFamily: "'DM Sans', sans-serif",
};

function getMonthlyData() {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleString('default', { month: 'short', year: '2-digit' }),
      year:  d.getFullYear(),
      month: d.getMonth(),
      total: 0
    });
  }
  expenses.forEach(e => {
    const d = new Date(e.date);
    const m = months.find(x => x.year === d.getFullYear() && x.month === d.getMonth());
    if (m) m.total += parseFloat(e.amount);
  });
  return months;
}

function getCategoryData() {
  const totals = {};
  expenses.forEach(e => {
    totals[e.category] = (totals[e.category] || 0) + parseFloat(e.amount);
  });
  return totals;
}

function buildLineChart(canvasId, chartRef) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return null;
  if (chartRef) chartRef.destroy();
  const monthly = getMonthlyData();
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: monthly.map(m => m.label),
      datasets: [{
        label: 'Spending ($)',
        data: monthly.map(m => m.total),
        borderColor: '#f5a623',
        backgroundColor: 'rgba(245,166,35,0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: '#f5a623',
        pointRadius: 5,
        pointHoverRadius: 7,
        tension: 0.4,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: CHART_DEFAULTS.tooltipBg,
          titleColor: '#f5a623',
          bodyColor: '#f0ece4',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: { label: ctx => ` $${ctx.parsed.y.toFixed(2)}` }
        }
      },
      scales: {
        x: {
          grid: { color: CHART_DEFAULTS.gridColor },
          ticks: { color: CHART_DEFAULTS.color, font: { family: CHART_DEFAULTS.fontFamily, size: 12 } }
        },
        y: {
          grid: { color: CHART_DEFAULTS.gridColor },
          ticks: {
            color: CHART_DEFAULTS.color,
            font: { family: CHART_DEFAULTS.fontFamily, size: 12 },
            callback: v => '$' + v.toLocaleString()
          }
        }
      }
    }
  });
}

function buildDoughnutChart(canvasId, chartRef, legendId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return null;
  if (chartRef) chartRef.destroy();
  const catData = getCategoryData();
  const labels = Object.keys(catData);
  const data   = Object.values(catData);
  const colors = labels.map(l => CATEGORY_META[l]?.color || '#555');

  if (legendId) {
    const legend = document.getElementById(legendId);
    legend.innerHTML = labels.length
      ? labels.map((l, i) => `
          <div class="legend-item">
            <span class="legend-dot" style="background:${colors[i]}"></span>
            <span>${CATEGORY_META[l]?.emoji || ''} ${l}</span>
            <span style="margin-left:auto;font-weight:600;color:var(--text)">$${data[i].toFixed(2)}</span>
          </div>`).join('')
      : '<span style="color:var(--text-3);font-size:13px">No data yet</span>';
  }

  if (!labels.length) {
    const empty = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: ['No Data'], datasets: [{ data: [1], backgroundColor: ['#242429'], borderWidth: 0 }] },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        },
        cutout: '70%'
      }
    });
    return empty;
  }

  return new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderWidth: 2,
        borderColor: '#141417',
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: CHART_DEFAULTS.tooltipBg,
          titleColor: '#f0ece4',
          bodyColor: '#f5a623',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: ctx => ` $${ctx.parsed.toFixed(2)} (${((ctx.parsed / data.reduce((a,b)=>a+b,0))*100).toFixed(1)}%)`
          }
        }
      },
      cutout: '68%'
    }
  });
}

// ── RENDER ────────────────────────────────────
function renderAll() {
  renderStats();
  renderTable(expenses);
  renderCharts();
  renderCategoryBreakdown();
}

function renderStats() {
  const total = expenses.reduce((s, e) => s + parseFloat(e.amount), 0);
  document.getElementById('stat-total').textContent = '$' + total.toFixed(2);
  document.getElementById('stat-count').textContent = expenses.length;

  const now = new Date();
  const thisMonth = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const monthTotal = thisMonth.reduce((s, e) => s + parseFloat(e.amount), 0);
  document.getElementById('stat-month').textContent = '$' + monthTotal.toFixed(2);
  document.getElementById('stat-month-label').textContent = now.toLocaleString('default', { month: 'long', year: 'numeric' });

  const catData = getCategoryData();
  const top = Object.entries(catData).sort((a,b) => b[1]-a[1])[0];
  document.getElementById('stat-top').textContent = top ? `${CATEGORY_META[top[0]]?.emoji || ''} ${top[0]}` : '—';
}

function renderTable(data) {
  const tbody = document.getElementById('expense-tbody');
  const emptyRow = document.getElementById('empty-row');

  const rows = tbody.querySelectorAll('tr:not(#empty-row)');
  rows.forEach(r => r.remove());

  if (!data.length) {
    emptyRow.style.display = '';
    return;
  }
  emptyRow.style.display = 'none';

  const sorted = [...data].sort((a,b) => new Date(b.date) - new Date(a.date));
  sorted.forEach(exp => {
    const tr = document.createElement('tr');
    const meta = CATEGORY_META[exp.category] || { emoji: '📦', color: '#7b8ef5' };
    tr.innerHTML = `
      <td>${formatDate(exp.date)}</td>
      <td>${escHtml(exp.description)}</td>
      <td>
        <span class="category-badge" style="color:${meta.color}">
          ${meta.emoji} ${exp.category}
        </span>
      </td>
      <td class="amount-cell">$${parseFloat(exp.amount).toFixed(2)}</td>
      <td>
        <div class="action-btns">
          <button class="action-btn edit" onclick="openEdit('${exp.id}')">Edit</button>
          <button class="action-btn del"  onclick="deleteExpense('${exp.id}')">Delete</button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });
}

function renderCharts() {
  lineChart     = buildLineChart('lineChart', lineChart);
  doughnutChart = buildDoughnutChart('doughnutChart', doughnutChart, 'doughnut-legend');
  lineChart2    = buildLineChart('lineChart2', lineChart2);
  doughnutChart2 = buildDoughnutChart('doughnutChart2', doughnutChart2, null);
}

function renderCategoryBreakdown() {
  const el = document.getElementById('category-breakdown');
  if (!el) return;
  const catData = getCategoryData();
  const maxVal = Math.max(...Object.values(catData), 1);
  el.innerHTML = Object.entries(catData).length
    ? Object.entries(catData)
        .sort((a,b) => b[1]-a[1])
        .map(([cat, val]) => {
          const meta = CATEGORY_META[cat] || { emoji: '📦', color: '#7b8ef5' };
          const pct = ((val / maxVal) * 100).toFixed(1);
          return `
            <div class="breakdown-item">
              <span class="breakdown-label">${meta.emoji} ${cat}</span>
              <div class="breakdown-bar-bg">
                <div class="breakdown-bar" style="width:${pct}%;background:${meta.color}"></div>
              </div>
              <span class="breakdown-amount">$${val.toFixed(2)}</span>
            </div>`;
        }).join('')
    : '<span style="color:var(--text-3);font-size:13px">No data yet</span>';
}

// ── MODAL ─────────────────────────────────────
function openModal(id) {
  editingId = id || null;
  const modal = document.getElementById('modal-overlay');
  document.getElementById('form-error').textContent = '';
  document.getElementById('modal-title').textContent = id ? 'Edit Expense' : 'Add Expense';
  document.getElementById('save-expense-btn').textContent = id ? 'Update Expense' : 'Save Expense';

  if (id) {
    const e = expenses.find(x => x.id === id);
    if (e) {
      document.getElementById('expense-date').value     = e.date;
      document.getElementById('expense-amount').value   = e.amount;
      document.getElementById('expense-desc').value     = e.description;
      document.getElementById('expense-category').value = e.category;
    }
  } else {
    document.getElementById('expense-date').value     = todayStr();
    document.getElementById('expense-amount').value   = '';
    document.getElementById('expense-desc').value     = '';
    document.getElementById('expense-category').value = 'Food';
  }
  modal.classList.add('open');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  editingId = null;
}

function saveExpense() {
  const date   = document.getElementById('expense-date').value;
  const amount = parseFloat(document.getElementById('expense-amount').value);
  const desc   = document.getElementById('expense-desc').value.trim();
  const cat    = document.getElementById('expense-category').value;
  const err    = document.getElementById('form-error');

  if (!date)        { err.textContent = 'Please select a date.'; return; }
  if (!desc)        { err.textContent = 'Please enter a description.'; return; }
  if (!amount || amount <= 0) { err.textContent = 'Please enter a valid amount.'; return; }
  err.textContent = '';

  if (editingId) {
    const idx = expenses.findIndex(e => e.id === editingId);
    if (idx > -1) expenses[idx] = { ...expenses[idx], date, amount, description: desc, category: cat };
  } else {
    expenses.push({ id: uid(), date, amount, description: desc, category: cat });
  }

  saveExpenses();
  renderAll();
  closeModal();
}

function openEdit(id)   { openModal(id); }

function deleteExpense(id) {
  if (!confirm('Delete this expense?')) return;
  expenses = expenses.filter(e => e.id !== id);
  saveExpenses();
  renderAll();
}

// ── TABS ──────────────────────────────────────
function switchTab(name) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${name}`)?.classList.add('active');
  document.querySelector(`.nav-item[data-tab="${name}"]`)?.classList.add('active');
  // Rebuild charts for the analytics tab (canvas might be freshly visible)
  if (name === 'charts') {
    setTimeout(() => {
      lineChart2     = buildLineChart('lineChart2', lineChart2);
      doughnutChart2 = buildDoughnutChart('doughnutChart2', doughnutChart2, null);
      renderCategoryBreakdown();
    }, 50);
  }
}

// ── SEARCH / FILTER ───────────────────────────
function applyFilters() {
  const q   = document.getElementById('search-input').value.toLowerCase();
  const cat = document.getElementById('filter-category').value;
  const filtered = expenses.filter(e => {
    const matchQ   = !q || e.description.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
    const matchCat = !cat || e.category === cat;
    return matchQ && matchCat;
  });
  renderTable(filtered);
}

// ── UTILS ─────────────────────────────────────
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function formatDate(str) {
  const d = new Date(str + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function escHtml(s) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ── EVENTS ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // Login
  document.getElementById('login-btn').addEventListener('click', login);
  document.getElementById('login-password').addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
  document.getElementById('login-username').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('login-password').focus(); });
  document.getElementById('logout-btn').addEventListener('click', logout);

  // Nav tabs
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Modal triggers
  document.getElementById('open-modal-btn').addEventListener('click',   () => openModal());
  document.getElementById('open-modal-btn-2').addEventListener('click', () => openModal());
  document.getElementById('modal-close').addEventListener('click',  closeModal);
  document.getElementById('cancel-btn').addEventListener('click',   closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => { if (e.target === document.getElementById('modal-overlay')) closeModal(); });
  document.getElementById('save-expense-btn').addEventListener('click', saveExpense);

  // Search & filter
  document.getElementById('search-input').addEventListener('input', applyFilters);
  document.getElementById('filter-category').addEventListener('change', applyFilters);

  // Auto-login if session exists
  if (currentUser) {
    showApp();
  }
});
