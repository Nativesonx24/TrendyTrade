// Simple page script for Trendy Trade
const darkToggle = document.getElementById('dark-toggle');
const navLists = document.getElementById('navlists');
const menuButton = document.querySelector('[data-menu-button]');
const themeKey = 'trendytrade-theme';
const userStorageKey = 'trendytrade-user';
const currentUserKey = 'trendytrade-current-user';
const otpCodeKey = 'trendytrade-otp-code';
const otpEmailKey = 'trendytrade-otp-email';

function setTheme(theme) {
  if (theme === 'dark') {
    document.body.classList.add('dark-mode');
    if (darkToggle) {
      darkToggle.classList.add('ri-moon-fill');
      darkToggle.classList.remove('ri-sun-fill');
    }
  } else {
    document.body.classList.remove('dark-mode');
    if (darkToggle) {
      darkToggle.classList.add('ri-sun-fill');
      darkToggle.classList.remove('ri-moon-fill');
    }
  }
}

function loadTheme() {
  const savedTheme = localStorage.getItem(themeKey) || 'light';
  setTheme(savedTheme);
}

function setFormMessage(element, message, type = 'success') {
  if (!element) return;
  element.textContent = message;
  element.style.color = type === 'error' ? '#dc2626' : '#16a34a';
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value) {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function formatChartLabel(timestamp, range) {
  const date = new Date(timestamp);
  if (range === '1') {
    return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  if (range === '7' || range === '30') {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
  return `${date.getMonth() + 1}/${date.getDate()}/${String(date.getFullYear()).slice(-2)}`;
}

function drawPriceChart(points) {
  const canvas = document.getElementById('market-chart');
  if (!canvas || !points || points.length === 0) return;

  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth * window.devicePixelRatio;
  const height = canvas.clientHeight * window.devicePixelRatio;
  canvas.width = width;
  canvas.height = height;
  ctx.clearRect(0, 0, width, height);

  const values = points.map((point) => point[1]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = 40 * window.devicePixelRatio;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 3 * window.devicePixelRatio;
  ctx.beginPath();

  points.forEach((point, index) => {
    const x = padding + (plotWidth * index) / (points.length - 1);
    const y = padding + plotHeight - ((point[1] - min) / (max - min || 1)) * plotHeight;
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();

  const gradient = ctx.createLinearGradient(0, padding, 0, height - padding);
  gradient.addColorStop(0, 'rgba(37, 99, 235, 0.28)');
  gradient.addColorStop(1, 'rgba(37, 99, 235, 0.04)');
  ctx.lineTo(padding + plotWidth, height - padding);
  ctx.lineTo(padding, height - padding);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1 * window.devicePixelRatio;
  ctx.setLineDash([4 * window.devicePixelRatio, 4 * window.devicePixelRatio]);
  for (let i = 0; i <= 4; i += 1) {
    const y = padding + (plotHeight * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const labelCount = Math.min(6, points.length);
  ctx.fillStyle = '#475569';
  ctx.font = `${12 * window.devicePixelRatio}px Poppins, sans-serif`;
  ctx.textAlign = 'center';
  for (let i = 0; i < labelCount; i += 1) {
    const index = Math.floor((points.length - 1) * (i / (labelCount - 1)));
    const label = formatChartLabel(points[index][0], window.selectedChartRange);
    const x = padding + (plotWidth * index) / (points.length - 1);
    const y = height - padding + 20 * window.devicePixelRatio;
    ctx.fillText(label, x, y);
  }
}

if (darkToggle) {
  loadTheme();
  darkToggle.addEventListener('click', () => {
    const nextTheme = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem(themeKey, nextTheme);
  });
}

if (menuButton && navLists) {
  menuButton.addEventListener('click', () => {
    navLists.classList.toggle('open');
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.nav')) {
      navLists.classList.remove('open');
    }
  });

  navLists.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLists.classList.remove('open');
    });
  });
}

// Smooth scroll fallback for anchor links.
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const targetId = link.getAttribute('href').slice(1);
    const target = document.getElementById(targetId);
    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
      if (navLists) {
        navLists.classList.remove('open');
      }
    }
  });
});

const marketGrid = document.getElementById('market-grid');
const marketStatus = document.getElementById('market-status');
const marketUpdated = document.getElementById('market-updated');
const chartTitle = document.getElementById('chart-title');
const chartSubtitle = document.getElementById('chart-subtitle');
const chartStatus = document.getElementById('chart-status');
const chartUpdated = document.getElementById('chart-updated');
const chartLegend = document.getElementById('chart-legend');
const chartRanges = document.querySelectorAll('.chart__range');
const chartCanvas = document.getElementById('market-chart');

let coins = [];
let selectedCoinId = 'bitcoin';
let selectedChartRange = '1';

async function fetchMarketPrices() {
  if (!marketGrid) return;
  marketStatus.textContent = 'Loading prices...';
  try {
    const response = await fetch(
      'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,tether,ripple&order=market_cap_desc&per_page=4&page=1&sparkline=false&price_change_percentage=24h'
    );
    if (!response.ok) throw new Error('Market data unavailable');

    coins = await response.json();
    renderMarketGrid();
    marketStatus.textContent = 'Live';
    marketUpdated.textContent = `Last updated: ${new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })}`;
    if (!selectedCoinId && coins.length) selectedCoinId = coins[0].id;
    await loadCoinChart(selectedCoinId, selectedChartRange);
  } catch (error) {
    marketStatus.textContent = 'Unable to load prices';
    console.error(error);
  }
}

function renderMarketGrid() {
  marketGrid.innerHTML = '';
  coins.forEach((coin) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'market-card';
    if (coin.id === selectedCoinId) {
      card.classList.add('selected');
    }
    card.dataset.coinId = coin.id;
    card.innerHTML = `
      <div class="market-card__header">
        <div>
          <img src="${coin.image}" alt="${coin.name}" width="28" height="28" />
          <span class="market-card__symbol">${coin.symbol.toUpperCase()}</span>
        </div>
        <span class="market-card__price">${formatCurrency(coin.current_price)}</span>
      </div>
      <p class="market-card__name">${coin.name}</p>
      <p class="market-card__change ${coin.price_change_percentage_24h < 0 ? 'negative' : 'positive'}">
        ${formatPercent(coin.price_change_percentage_24h)}
      </p>
    `;
    card.addEventListener('click', () => selectMarketCard(coin.id));
    marketGrid.append(card);
  });
}

function selectMarketCard(coinId) {
  selectedCoinId = coinId;
  document.querySelectorAll('.market-card').forEach((card) => {
    card.classList.toggle('selected', card.dataset.coinId === coinId);
  });
  const coin = coins.find((item) => item.id === coinId);
  if (coin) {
    chartTitle.textContent = coin.name;
    chartSubtitle.textContent = `View ${coin.symbol.toUpperCase()} price trend for the selected range.`;
  }
  loadCoinChart(coinId, selectedChartRange);
}

function getChartRangeLabel(range) {
  switch (range) {
    case '1':
      return '24-hour';
    case '7':
      return '7-day';
    case '30':
      return '30-day';
    case '365':
      return '1-year';
    case '1825':
      return '5-year';
    default:
      return 'range';
  }
}

async function loadCoinChart(coinId, range) {
  if (!chartCanvas || !chartTitle) return;
  chartStatus.textContent = 'Loading chart...';
  try {
    const response = await fetch(
      `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=${range}&interval=${range === '1' ? 'hourly' : 'daily'}`
    );
    if (!response.ok) throw new Error('Chart data unavailable');
    const data = await response.json();
    const points = data.prices || [];
    if (points.length === 0) throw new Error('No chart data');
    window.selectedChartRange = range;
    chartStatus.textContent = `Live ${getChartRangeLabel(range)} trend`;
    chartUpdated.textContent = `Last updated: ${formatTimestamp(Date.now())}`;
    chartLegend.innerHTML = `Showing ${points.length} data points`; 
    drawPriceChart(points);
  } catch (error) {
    chartStatus.textContent = 'Unable to load chart';
    console.error(error);
  }
}

if (chartRanges.length) {
  chartRanges.forEach((button) => {
    button.addEventListener('click', () => {
      chartRanges.forEach((item) => item.classList.remove('is-active'));
      button.classList.add('is-active');
      selectedChartRange = button.dataset.range;
      loadCoinChart(selectedCoinId, selectedChartRange);
    });
  });
}

if (marketGrid) {
  fetchMarketPrices();
  setInterval(fetchMarketPrices, 60000);
}

const API_BASE = (() => {
  if (window.location.protocol === 'file:') return 'http://localhost:3000';
  if (window.location.origin === 'null') return 'http://localhost:3000';
  return window.location.origin;
})();

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const sendOtpBtn = document.getElementById('send-otp-btn');
const otpInput = document.getElementById('register-otp');
const otpNote = document.getElementById('otp-note');
const logoutBtn = document.getElementById('logout-btn');
const depositForm = document.getElementById('deposit-form');
const tradeButton = document.getElementById('start-trading-btn');
const depositSummary = document.getElementById('deposited-amount');
const balanceSummary = document.getElementById('account-balance');
const openTrades = document.getElementById('open-trades');
const dashboardWelcome = document.getElementById('dashboard-welcome');
const depositStatus = document.getElementById('deposit-status');
const copyWalletBtn = document.getElementById('copy-wallet-btn');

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

function getCurrentUser() {
  const user = localStorage.getItem(currentUserKey);
  return user ? JSON.parse(user) : null;
}

function setCurrentUser(user) {
  localStorage.setItem(currentUserKey, JSON.stringify(user));
}

function clearCurrentUser() {
  localStorage.removeItem(currentUserKey);
}

async function loadDashboardState() {
  const currentUser = getCurrentUser();
  if (!currentUser) return;

  try {
    const response = await apiFetch(`/api/user?email=${encodeURIComponent(currentUser.email)}`);
    if (!response.ok) {
      throw new Error('Unable to load dashboard data.');
    }
    const data = await response.json();
    if (depositSummary) depositSummary.textContent = formatCurrency(data.balance || 0);
    if (balanceSummary) balanceSummary.textContent = formatCurrency(data.balance || 0);
    if (openTrades) openTrades.textContent = data.user.trades || 0;
    if (depositStatus) {
      depositStatus.textContent = data.balance > 0
        ? `Approval Status: ${data.pendingDeposits} pending deposit(s).`
        : 'Approval Status: No deposit yet.';
    }
    if (dashboardWelcome) {
      dashboardWelcome.textContent = `Logged in as: ${data.user.name}`;
    }
  } catch (error) {
    console.error(error);
  }
}

async function ensureDashboardUser() {
  const currentUser = getCurrentUser();
  if (window.location.pathname.endsWith('dashboard.html') && !currentUser) {
    window.location.href = 'login.html';
    return null;
  }
  if (dashboardWelcome && currentUser) {
    dashboardWelcome.textContent = `Logged in as: ${currentUser.name}`;
  }
  if (window.location.pathname.endsWith('dashboard.html') && currentUser) {
    await loadDashboardState();
  }
  return currentUser;
}

if (sendOtpBtn) {
  sendOtpBtn.addEventListener('click', async () => {
    const email = registerForm ? registerForm.email.value.trim() : '';
    if (!validateEmail(email)) {
      setFormMessage(otpNote, 'Enter a valid email before sending OTP.', 'error');
      return;
    }

    try {
      const response = await apiFetch('/api/send-otp', {
        method: 'POST',
        body: { email },
      });
      const result = await response.json();
      if (!response.ok) {
        setFormMessage(otpNote, result.error || 'Unable to send OTP.', 'error');
        return;
      }
      setFormMessage(otpNote, result.message || `OTP sent to ${email}.`, 'success');
      sendOtpBtn.disabled = true;
      setTimeout(() => {
        sendOtpBtn.disabled = false;
      }, 60000);
    } catch (error) {
      setFormMessage(otpNote, 'Unable to send OTP. Check your backend server.', 'error');
      console.error(error);
    }
  });
}

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = loginForm.email.value.trim();
    const password = loginForm.password.value.trim();
    const feedback = document.getElementById('login-feedback');

    if (!email || !password) {
      setFormMessage(feedback, 'Please enter both email and password.', 'error');
      return;
    }

    try {
      const response = await apiFetch('/api/login', {
        method: 'POST',
        body: { email, password },
      });
      const result = await response.json();
      if (!response.ok) {
        setFormMessage(feedback, result.error || 'Invalid login credentials.', 'error');
        return;
      }
      setCurrentUser(result.user);
      setFormMessage(feedback, 'Welcome back! Redirecting to the dashboard...', 'success');
      setTimeout(() => {
        window.location.href = 'dashboard.html';
      }, 1000);
    } catch (error) {
      setFormMessage(feedback, 'Unable to login. Check your backend server.', 'error');
      console.error(error);
    }
  });
}

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = registerForm.name.value.trim();
    const email = registerForm.email.value.trim();
    const password = registerForm.password.value.trim();
    const confirm = registerForm.confirmPassword.value.trim();
    const otp = otpInput ? otpInput.value.trim() : '';
    const feedback = document.getElementById('register-feedback');

    if (!name || !email || !password || !confirm || !otp) {
      setFormMessage(feedback, 'Please complete all registration fields and OTP.', 'error');
      return;
    }

    if (!validateEmail(email)) {
      setFormMessage(feedback, 'Enter a valid email address.', 'error');
      return;
    }

    if (password !== confirm) {
      setFormMessage(feedback, 'Passwords do not match.', 'error');
      return;
    }

    try {
      const response = await apiFetch('/api/register', {
        method: 'POST',
        body: { name, email, password, otp },
      });
      const result = await response.json();
      if (!response.ok) {
        setFormMessage(feedback, result.error || 'Unable to create account.', 'error');
        return;
      }
      setFormMessage(feedback, 'Account created! Redirecting to sign in...', 'success');
      setTimeout(() => {
        window.location.href = 'login.html';
      }, 1200);
    } catch (error) {
      setFormMessage(feedback, 'Unable to register. Check your backend server.', 'error');
      console.error(error);
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    clearCurrentUser();
  });
}

if (depositForm || tradeButton || dashboardWelcome) {
  ensureDashboardUser();
}

if (depositForm) {
  depositForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const amount = parseFloat(document.getElementById('deposit-amount').value);
    const feedback = document.getElementById('deposit-feedback');
    const currentUser = getCurrentUser();

    if (!currentUser) {
      window.location.href = 'login.html';
      return;
    }

    if (!amount || amount <= 0) {
      setFormMessage(feedback, 'Enter a valid deposit amount.', 'error');
      return;
    }

    try {
      const response = await apiFetch('/api/deposit', {
        method: 'POST',
        body: { email: currentUser.email, amount },
      });
      const result = await response.json();
      if (!response.ok) {
        setFormMessage(feedback, result.error || 'Unable to submit deposit.', 'error');
        return;
      }
      setFormMessage(feedback, `Deposit request accepted: $${amount.toFixed(2)} is pending approval.`, 'success');
      document.getElementById('deposit-amount').value = '';
      await loadDashboardState();
    } catch (error) {
      setFormMessage(feedback, 'Unable to submit deposit. Check your backend server.', 'error');
      console.error(error);
    }
  });
}

if (copyWalletBtn) {
  copyWalletBtn.addEventListener('click', () => {
    const address = document.getElementById('btc-wallet-address').textContent;
    navigator.clipboard
      .writeText(address)
      .then(() => {
        alert('Wallet address copied to clipboard.');
      })
      .catch(() => {
        alert('Copy failed. Please copy the address manually.');
      });
  });
}

if (tradeButton) {
  tradeButton.addEventListener('click', async () => {
    const feedback = document.getElementById('trade-feedback');
    const currentUser = getCurrentUser();

    if (!currentUser) {
      window.location.href = 'login.html';
      return;
    }

    try {
      const response = await apiFetch('/api/trade', {
        method: 'POST',
        body: { email: currentUser.email },
      });
      const result = await response.json();
      if (!response.ok) {
        setFormMessage(feedback, result.error || 'Unable to start trading.', 'error');
        return;
      }
      setFormMessage(feedback, 'Trading session started! Your capital is now deployed.', 'success');
      await loadDashboardState();
    } catch (error) {
      setFormMessage(feedback, 'Unable to start trading. Check your backend server.', 'error');
      console.error(error);
    }
  });
}
