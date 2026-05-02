const path = require('path');
const fs = require('fs/promises');
const express = require('express');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const OTP_FILE = path.join(DATA_DIR, 'otp.json');
const DEPOSITS_FILE = path.join(DATA_DIR, 'deposits.json');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@trendytrade.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const MAIL_FROM = process.env.MAIL_FROM || 'Trendy Trade <no-reply@trendytrade.com>';

const smtpEnabled = Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT);
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.example.com',
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  auth: process.env.SMTP_USER
    ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      }
    : undefined,
});

async function ensureJsonFile(filePath, defaultValue) {
  try {
    await fs.access(filePath);
  } catch (error) {
    await fs.writeFile(filePath, JSON.stringify(defaultValue, null, 2), 'utf8');
  }
}

async function readJson(filePath) {
  await ensureJsonFile(filePath, []);
  const content = await fs.readFile(filePath, 'utf8');
  return JSON.parse(content || '[]');
}

async function writeJson(filePath, data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function sanitizeUser(user) {
  return {
    name: user.name,
    email: user.email,
    trades: user.trades || 0,
    createdAt: user.createdAt,
  };
}

async function sendOtpEmail(recipient, code) {
  const mailOptions = {
    from: MAIL_FROM,
    to: recipient,
    subject: 'Your Trendy Trade OTP Code',
    text: `Your Trendy Trade verification code is: ${code}`,
    html: `<p>Your Trendy Trade verification code is: <strong>${code}</strong></p>`,
  };

  if (!smtpEnabled) {
    console.info(`SMTP is not configured. OTP for ${recipient}: ${code}`);
    return { simulated: true };
  }

  const result = await transporter.sendMail(mailOptions);
  return { simulated: false, info: result }; 
}

async function initStorage() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await ensureJsonFile(USERS_FILE, []);
  await ensureJsonFile(OTP_FILE, []);
  await ensureJsonFile(DEPOSITS_FILE, []);
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get('/api/ping', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/send-otp', async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email is required.' });
  }

  const code = generateOtp();
  const otpRecords = await readJson(OTP_FILE);
  const expiresAt = Date.now() + 5 * 60 * 1000;
  const filtered = otpRecords.filter((item) => item.email !== email);
  filtered.push({ email, code, expiresAt });
  await writeJson(OTP_FILE, filtered);

  try {
    await sendOtpEmail(email, code);
    return res.json({ success: true, message: 'OTP has been sent to your email.' });
  } catch (error) {
    console.error('Failed to send OTP email:', error);
    return res.status(500).json({ error: 'Unable to send OTP email. Check SMTP settings.' });
  }
});

app.post('/api/register', async (req, res) => {
  const { name, email, password, otp } = req.body;
  if (!name || !email || !password || !otp) {
    return res.status(400).json({ error: 'All registration fields are required.' });
  }

  const users = await readJson(USERS_FILE);
  const existing = users.find((user) => user.email === email.toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'A user with this email already exists.' });
  }

  const otpRecords = await readJson(OTP_FILE);
  const storedOtp = otpRecords.find((item) => item.email === email.toLowerCase());
  if (!storedOtp || storedOtp.code !== otp || storedOtp.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'Invalid or expired OTP.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    name,
    email: email.toLowerCase(),
    passwordHash,
    trades: 0,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  await writeJson(USERS_FILE, users);
  await writeJson(OTP_FILE, otpRecords.filter((item) => item.email !== email.toLowerCase()));

  return res.json({ success: true, user: sanitizeUser(user) });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const users = await readJson(USERS_FILE);
  const user = users.find((item) => item.email === email.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  return res.json({ success: true, user: sanitizeUser(user) });
});

app.get('/api/user', async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ error: 'Email is required.' });
  }

  const users = await readJson(USERS_FILE);
  const user = users.find((item) => item.email === email.toLowerCase());
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const deposits = await readJson(DEPOSITS_FILE);
  const userDeposits = deposits.filter((item) => item.email === email.toLowerCase());
  const approvedTotal = userDeposits.filter((item) => item.status === 'approved').reduce((sum, item) => sum + item.amount, 0);
  const pendingCount = userDeposits.filter((item) => item.status === 'pending').length;

  return res.json({
    user: sanitizeUser(user),
    balance: approvedTotal,
    pendingDeposits: pendingCount,
    deposits: userDeposits,
  });
});

app.post('/api/deposit', async (req, res) => {
  const { email, amount } = req.body;
  if (!email || !amount || typeof amount !== 'number' || amount <= 0) {
    return res.status(400).json({ error: 'Valid email and deposit amount are required.' });
  }

  const users = await readJson(USERS_FILE);
  const user = users.find((item) => item.email === email.toLowerCase());
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const deposits = await readJson(DEPOSITS_FILE);
  const request = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    email: email.toLowerCase(),
    amount,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  deposits.push(request);
  await writeJson(DEPOSITS_FILE, deposits);

  return res.json({ success: true, deposit: request });
});

app.post('/api/trade', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Email is required.' });
  }

  const users = await readJson(USERS_FILE);
  const userIndex = users.findIndex((item) => item.email === email.toLowerCase());
  if (userIndex === -1) {
    return res.status(404).json({ error: 'User not found.' });
  }

  users[userIndex].trades = (users[userIndex].trades || 0) + 1;
  await writeJson(USERS_FILE, users);

  return res.json({ success: true, trades: users[userIndex].trades });
});

app.post('/api/admin/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase() || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  return res.json({ success: true, admin: { email: ADMIN_EMAIL } });
});

app.get('/api/admin/deposits', async (req, res) => {
  const deposits = await readJson(DEPOSITS_FILE);
  return res.json({ deposits });
});

app.post('/api/admin/deposits/:id/approve', async (req, res) => {
  const { id } = req.params;
  const deposits = await readJson(DEPOSITS_FILE);
  const depositIndex = deposits.findIndex((item) => item.id === id);
  if (depositIndex === -1) {
    return res.status(404).json({ error: 'Deposit request not found.' });
  }

  deposits[depositIndex].status = 'approved';
  deposits[depositIndex].approvedAt = new Date().toISOString();
  await writeJson(DEPOSITS_FILE, deposits);

  return res.json({ success: true, deposit: deposits[depositIndex] });
});

app.get('/api/admin/users', async (req, res) => {
  const users = await readJson(USERS_FILE);
  return res.json({ users: users.map(sanitizeUser) });
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API route not found.' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

initStorage()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Trendy Trade backend server running on http://localhost:${PORT}`);
      if (!smtpEnabled) {
        console.log('SMTP is not configured. OTP emails will be logged to the console.');
      }
    });
  })
  .catch((error) => {
    console.error('Failed to initialize storage:', error);
    process.exit(1);
  });
