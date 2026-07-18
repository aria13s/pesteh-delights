'use strict';

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

// ── POST /api/admin/login ─────────────────────────────────────
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required.' });
  }

  const validUser = username === process.env.ADMIN_USERNAME;
  const validPass = password === process.env.ADMIN_PASSWORD;

  // Constant-time-ish comparison to avoid timing attacks
  if (!validUser || !validPass) {
    // Small delay to slow brute-force
    await new Promise(r => setTimeout(r, 400));
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  const token = jwt.sign(
    { username, role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );

  return res.json({ token, username, expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
});

// ── All routes below this point require a valid JWT ───────────
router.use(requireAuth);

// ── GET /api/admin/stats ──────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const rsTotal = await db.execute("SELECT COUNT(*) AS c FROM orders");
    const rsNew = await db.execute("SELECT COUNT(*) AS c FROM orders WHERE status = 'new'");
    const rsMenu = await db.execute("SELECT COUNT(*) AS c FROM menu_items WHERE available = 1");

    res.json({ 
      total: Number(rsTotal.rows[0].c), 
      newOrders: Number(rsNew.rows[0].c), 
      menuCount: Number(rsMenu.rows[0].c) 
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── GET /api/admin/orders ─────────────────────────────────────
router.get('/orders', async (req, res) => {
  const { status, limit = 50, offset = 0 } = req.query;

  try {
    let query = 'SELECT * FROM orders';
    const args = [];

    if (status && ['new', 'read', 'replied'].includes(status)) {
      query += ' WHERE status = ?';
      args.push(status);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    args.push(Number(limit), Number(offset));

    const rsOrders = await db.execute({ sql: query, args });
    
    let countQuery = status ? 'SELECT COUNT(*) AS c FROM orders WHERE status = ?' : 'SELECT COUNT(*) AS c FROM orders';
    let countArgs = status ? [status] : [];
    const rsTotal = await db.execute({ sql: countQuery, args: countArgs });

    res.json({ orders: rsOrders.rows, total: Number(rsTotal.rows[0].c) });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── PATCH /api/admin/orders/:id — Update order status ────────
router.patch('/orders/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['new', 'read', 'replied'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Use: new, read, replied.' });
  }

  try {
    const result = await db.execute({
      sql: 'UPDATE orders SET status = ? WHERE id = ?',
      args: [status, Number(id)]
    });

    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const rs = await db.execute({ sql: 'SELECT * FROM orders WHERE id = ?', args: [Number(id)] });
    res.json({ order: rs.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── DELETE /api/admin/orders/:id ─────────────────────────────
router.delete('/orders/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.execute({ sql: 'DELETE FROM orders WHERE id = ?', args: [Number(id)] });
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── GET /api/admin/menu — All items (including unavailable) ───
router.get('/menu', async (req, res) => {
  try {
    const rs = await db.execute('SELECT * FROM menu_items ORDER BY sort_order ASC, id ASC');
    res.json({ items: rs.rows });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── POST /api/admin/menu — Add menu item ─────────────────────
router.post('/menu', async (req, res) => {
  const { name, name_fa, description, category, available = 1, sort_order = 0 } = req.body;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Item name is required.' });
  }

  try {
    const result = await db.execute({
      sql: `INSERT INTO menu_items (name, name_fa, description, category, available, sort_order)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        name.trim().slice(0, 150),
        (name_fa || '').trim().slice(0, 150) || null,
        (description || '').trim().slice(0, 500) || null,
        (category || 'other').trim().slice(0, 50),
        available ? 1 : 0,
        Number(sort_order) || 0
      ]
    });

    const rs = await db.execute({ sql: 'SELECT * FROM menu_items WHERE id = ?', args: [Number(result.lastInsertRowid)] });
    res.status(201).json({ item: rs.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── PATCH /api/admin/menu/:id — Update menu item ─────────────
router.patch('/menu/:id', async (req, res) => {
  const { id } = req.params;
  
  try {
    const rs = await db.execute({ sql: 'SELECT * FROM menu_items WHERE id = ?', args: [Number(id)] });
    const existing = rs.rows[0];

    if (!existing) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }

    const merged = {
      name:        (req.body.name        ?? existing.name).toString().trim().slice(0, 150),
      name_fa:     (req.body.name_fa     !== undefined ? req.body.name_fa : (existing.name_fa || '')).toString().trim().slice(0, 150) || null,
      description: (req.body.description !== undefined ? req.body.description : (existing.description || '')).toString().trim().slice(0, 500) || null,
      category:    (req.body.category    ?? existing.category).toString().trim().slice(0, 50),
      available:   req.body.available !== undefined ? (req.body.available ? 1 : 0) : existing.available,
      sort_order:  req.body.sort_order !== undefined ? Number(req.body.sort_order) : existing.sort_order,
      id: Number(id),
    };

    await db.execute({
      sql: `UPDATE menu_items
            SET name = ?, name_fa = ?, description = ?, category = ?, available = ?, sort_order = ?
            WHERE id = ?`,
      args: [merged.name, merged.name_fa, merged.description, merged.category, merged.available, merged.sort_order, merged.id]
    });

    const rsUpdated = await db.execute({ sql: 'SELECT * FROM menu_items WHERE id = ?', args: [Number(id)] });
    res.json({ item: rsUpdated.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ── DELETE /api/admin/menu/:id ────────────────────────────────
router.delete('/menu/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.execute({ sql: 'DELETE FROM menu_items WHERE id = ?', args: [Number(id)] });
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
