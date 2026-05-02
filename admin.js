const adminLoginForm = document.getElementById('admin-login-form');
const adminFeedback = document.getElementById('admin-feedback');
const adminLoginView = document.getElementById('admin-login-view');
const adminPanelView = document.getElementById('admin-panel-view');
const adminRefreshBtn = document.getElementById('admin-refresh-btn');
const adminLogoutBtn = document.getElementById('admin-logout-btn');
const depositList = document.getElementById('deposit-list');
const adminSummary = document.getElementById('admin-summary');
const ADMIN_KEY = 'trendytrade-admin';

const API_BASE = (() => {
  if (window.location.protocol === 'file:') return 'http://localhost:3000';
  if (window.location.origin === 'null') return 'http://localhost:3000';
  return window.location.origin;
})();

async function apiFetch(route, options = {}) {
  const config = {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  };
  if (config.body && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }
  return fetch(`${API_BASE}${route}`, config);
}

function getAdminSession() {
  const session = localStorage.getItem(ADMIN_KEY);
  return session ? JSON.parse(session) : null;
}

function setAdminSession(admin) {
  localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
}

function clearAdminSession() {
  localStorage.removeItem(ADMIN_KEY);
}

function setFormMessage(element, message, type = 'success') {
  if (!element) return;
  element.textContent = message;
  element.style.color = type === 'error' ? '#dc2626' : '#16a34a';
}

function renderDepositRow(deposit) {
  const row = document.createElement('div');
  row.className = 'admin-row';
  row.innerHTML = `
    <div class="admin-row__left">
      <strong>${deposit.email}</strong>
      <p>Amount: $${deposit.amount.toFixed(2)}</p>
      <p>Status: ${deposit.status}</p>
      <p>Requested: ${new Date(deposit.createdAt).toLocaleString()}</p>
    </div>
    <div class="admin-row__right">
      ${deposit.status === 'pending' ? `<button data-id="${deposit.id}" class="btn btn-primary approve-btn">Approve</button>` : `<span class="approved-chip">Approved</span>`}
    </div>
  `;
  return row;
}

async function loadDeposits() {
  if (!depositList) return;
  depositList.innerHTML = 'Loading deposit requests...';

  try {
    const response = await apiFetch('/api/admin/deposits');
    if (!response.ok) {
      throw new Error('Unable to load deposits.');
    }
    const result = await response.json();
    const deposits = result.deposits || [];
    const pending = deposits.filter((item) => item.status === 'pending').length;
    const approved = deposits.filter((item) => item.status === 'approved').length;
    const total = deposits.length;

    if (adminSummary) {
      adminSummary.textContent = `${total} request(s), ${pending} pending, ${approved} approved.`;
    }

    depositList.innerHTML = '';
    if (deposits.length === 0) {
      depositList.textContent = 'No deposit requests have been submitted yet.';
      return;
    }

    deposits.forEach((deposit) => {
      const row = renderDepositRow(deposit);
      depositList.appendChild(row);
    });

    document.querySelectorAll('.approve-btn').forEach((button) => {
      button.addEventListener('click', async () => {
        const depositId = button.dataset.id;
        button.disabled = true;
        try {
          const approveResponse = await apiFetch(`/api/admin/deposits/${depositId}/approve`, {
            method: 'POST',
          });
          const approveResult = await approveResponse.json();
          if (!approveResponse.ok) {
            setFormMessage(adminFeedback, approveResult.error || 'Unable to approve deposit.', 'error');
            button.disabled = false;
            return;
          }
          setFormMessage(adminFeedback, `Deposit approved: $${approveResult.deposit.amount.toFixed(2)}.`, 'success');
          await loadDeposits();
        } catch (error) {
          setFormMessage(adminFeedback, 'Unable to approve deposit. Check your backend server.', 'error');
          console.error(error);
          button.disabled = false;
        }
      });
    });
  } catch (error) {
    depositList.textContent = 'Unable to load deposits. Please try again later.';
    console.error(error);
  }
}

function showAdminPanel() {
  if (adminLoginView) adminLoginView.classList.add('hidden');
  if (adminPanelView) adminPanelView.classList.remove('hidden');
  loadDeposits();
}

function showAdminLogin() {
  if (adminLoginView) adminLoginView.classList.remove('hidden');
  if (adminPanelView) adminPanelView.classList.add('hidden');
}

if (adminLoginForm) {
  adminLoginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = adminLoginForm.email.value.trim();
    const password = adminLoginForm.password.value.trim();

    if (!email || !password) {
      setFormMessage(adminFeedback, 'Enter admin email and password.', 'error');
      return;
    }

    try {
      const response = await apiFetch('/api/admin/login', {
        method: 'POST',
        body: { email, password },
      });
      const result = await response.json();
      if (!response.ok) {
        setFormMessage(adminFeedback, result.error || 'Invalid admin credentials.', 'error');
        return;
      }
      setAdminSession(result.admin);
      showAdminPanel();
    } catch (error) {
      setFormMessage(adminFeedback, 'Unable to log in. Check your backend server.', 'error');
      console.error(error);
    }
  });
}

if (adminRefreshBtn) {
  adminRefreshBtn.addEventListener('click', loadDeposits);
}

if (adminLogoutBtn) {
  adminLogoutBtn.addEventListener('click', () => {
    clearAdminSession();
    showAdminLogin();
  });
}

const adminSession = getAdminSession();
if (adminSession) {
  showAdminPanel();
} else {
  showAdminLogin();
}
