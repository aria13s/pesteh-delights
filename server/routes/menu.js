'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db');

// ── GET /api/menu — Public: available items only ──────────────
router.get('/', async (req, res) => {
  try {
    const rs = await db.execute(`
      SELECT id, name, name_fa, description, category
      FROM   menu_items
      WHERE  available = 1
      ORDER  BY sort_order ASC, id ASC
    `);

    res.json({ items: rs.rows });
  } catch (err) {
    console.error('Error fetching menu:', err);
    res.status(500).json({ error: 'Failed to fetch menu.' });
  }
});

module.exports = router;
