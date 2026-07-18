'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db');
const { sendOrderNotification } = require('../mailer');

// ── POST /api/orders — Submit a new order inquiry ─────────────
router.post('/', async (req, res) => {
  const { name, phone, sweet, message } = req.body;

  // Basic validation
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Please provide your name (at least 2 characters).' });
  }
  if (name.trim().length > 100) {
    return res.status(400).json({ error: 'Name is too long.' });
  }

  const ip = req.ip || req.connection?.remoteAddress || null;

  try {
    const result = await db.execute({
      sql: `INSERT INTO orders (name, phone, sweet, message, ip) VALUES (?, ?, ?, ?, ?)`,
      args: [
        name.trim().slice(0, 100),
        (phone  || '').trim().slice(0, 30) || null,
        (sweet  || '').trim().slice(0, 100) || null,
        (message || '').trim().slice(0, 2000) || null,
        ip
      ]
    });

    // Fetch the created order row (for the email) using lastInsertRowid
    const orderRs = await db.execute({
      sql: 'SELECT * FROM orders WHERE id = ?',
      args: [Number(result.lastInsertRowid)]
    });
    const order = orderRs.rows[0];

    // Fire-and-forget email notification (non-blocking)
    if (order) {
      sendOrderNotification(order).then(previewUrl => {
        if (previewUrl) {
          console.log(`✦  Order #${order.id} email preview: ${previewUrl}`);
        }
      });
    }

    return res.status(201).json({
      success: true,
      message: `Thank you, ${order ? order.name : name}! Leila will be in touch soon.`,
      orderId: order ? order.id : null,
    });
  } catch (err) {
    console.error('Error creating order:', err);
    return res.status(500).json({ error: 'Failed to save order. Please try again.' });
  }
});

// ── GET /api/orders — Public summary (count only, no PII) ─────
router.get('/count', async (req, res) => {
  try {
    const rs = await db.execute('SELECT COUNT(*) AS total FROM orders');
    res.json({ total: Number(rs.rows[0].total) });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
