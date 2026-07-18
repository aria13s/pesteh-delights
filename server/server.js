'use strict';

require('dotenv').config();

const express    = require('express');
const helmet     = require('helmet');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');
const path       = require('path');

// Initialise DB (runs migrations + seed on first run)
require('./db');

const ordersRouter = require('./routes/orders');
const menuRouter   = require('./routes/menu');
const adminRouter  = require('./routes/admin');

const app  = express();
const PORT = Number(process.env.PORT) || 3001;

// ── Security Headers ──────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // Relaxed for development; tighten in production
}));

// ── CORS ──────────────────────────────────────────────────────
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // Allow same-origin requests (no Origin header) and listed origins
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// ── Body Parsers ──────────────────────────────────────────────
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: false, limit: '50kb' }));

// ── Trust proxy (needed for accurate IP behind reverse proxy) ─
app.set('trust proxy', 1);

// ── Global Rate Limiters ──────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,                    // Max 5 order submissions per IP per hour
  message: { error: 'Too many order submissions. Please wait a while.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

app.use('/api/', apiLimiter);
app.use('/api/orders', orderLimiter);
app.use('/api/admin/login', loginLimiter);

// ── API Routes ────────────────────────────────────────────────
app.use('/api/orders', ordersRouter);
app.use('/api/menu',   menuRouter);
app.use('/api/admin',  adminRouter);

// ── Health Check ──────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Pesteh Delights API',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
  });
});

// ── Serve Static Frontend ─────────────────────────────────────
// Serves the main site from the parent directory
const staticRoot = path.join(__dirname, '..');
app.use(express.static(staticRoot, { index: 'index.html' }));

// Serve admin dashboard at /admin
const adminRoot = path.join(__dirname, '..', 'admin');
app.use('/admin', express.static(adminRoot, { index: 'index.html' }));

// ── 404 for unknown API routes ────────────────────────────────
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

// ── SPA fallback (non-API routes → index.html) ────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(staticRoot, 'index.html'));
});

// ── Global Error Handler ──────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error.' });
});

// ── Start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  🌿  Pesteh Delights Server');
  console.log('  ─────────────────────────────────────');
  console.log(`  🌐  Website:   http://localhost:${PORT}`);
  console.log(`  🔐  Admin:     http://localhost:${PORT}/admin`);
  console.log(`  ⚡  API:       http://localhost:${PORT}/api`);
  console.log(`  ✅  Health:    http://localhost:${PORT}/api/health`);
  console.log('  ─────────────────────────────────────');
  console.log(`  ENV: ${process.env.NODE_ENV || 'development'}`);
  console.log('');
});

module.exports = app; // For testing
