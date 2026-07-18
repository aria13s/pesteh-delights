'use strict';

const { createClient } = require('@libsql/client');
const path = require('path');
const fs = require('fs');

// On Render, we want to use process.env directly without dotenv interference.
// For local dev, create a .env file in the /server directory with your Turso credentials.
// The TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are read directly from the OS environment:
const isLocal = !process.env.TURSO_DATABASE_URL && require('fs').existsSync(require('path').join(__dirname, '.env'));

if (isLocal) {
  require('dotenv').config({ path: require('path').join(__dirname, '.env') });
}

// Fall back to local SQLite file if no remote URL is provided.
const db = createClient({
  url: process.env.TURSO_DATABASE_URL || `file:${require('path').join(__dirname, 'data', 'pesteh.db')}`,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

async function initDB() {
  try {
    // ── Schema Migrations ─────────────────────────────────────────
    await db.executeMultiple(`
      CREATE TABLE IF NOT EXISTS orders (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        phone       TEXT,
        sweet       TEXT,
        message     TEXT,
        status      TEXT    NOT NULL DEFAULT 'new',
        ip          TEXT,
        created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS menu_items (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        name_fa     TEXT,
        description TEXT,
        category    TEXT    NOT NULL DEFAULT 'other',
        available   INTEGER NOT NULL DEFAULT 1,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_menu_available    ON menu_items(available);
    `);

    // ── Seed Default Menu Items (only if table is empty) ─────────
    const rs = await db.execute('SELECT COUNT(*) AS c FROM menu_items');
    const menuCount = Number(rs.rows[0].c);

    if (menuCount === 0) {
      console.log('✦  Seeding default menu items...');
      
      const items = [
        { name: 'Pistachio Baklava', name_fa: 'باقلوا پسته', description: 'Layers of crispy phyllo pastry filled with crushed pistachios, drenched in rose water and honey syrup.', category: 'baklava', available: 1, sort_order: 1 },
        { name: 'Saffron Pistachio Cake', name_fa: 'کیک زعفران و پسته', description: 'A stunning layered cake infused with golden saffron, topped with pistachio crumble and silver leaf.', category: 'cake', available: 1, sort_order: 2 },
        { name: 'Assorted Persian Box', name_fa: 'جعبه شیرینی ایرانی', description: 'Gaz nougat, nan-e nokhodchi cookies, sholeh zard, and date confections — a celebration in a box.', category: 'box', available: 1, sort_order: 3 },
        { name: 'Nan-e Nokhodchi', name_fa: 'نان نخودچی', description: 'Delicate Persian chickpea flour cookies flavoured with rosewater and cardamom.', category: 'cookies', available: 1, sort_order: 4 },
        { name: 'Gaz Nougat', name_fa: 'گز', description: 'Traditional Isfahan-style nougat loaded with whole pistachios and fragrant rosewater.', category: 'confection', available: 1, sort_order: 5 },
        { name: 'Custom Order', name_fa: 'سفارش خاص', description: 'Have something special in mind? Leila crafts custom sweets for weddings, Nowruz, and celebrations.', category: 'custom', available: 1, sort_order: 6 },
      ];

      for (const item of items) {
        await db.execute({
          sql: `INSERT INTO menu_items (name, name_fa, description, category, available, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
          args: [item.name, item.name_fa, item.description, item.category, item.available, item.sort_order]
        });
      }
      console.log('✦  Menu seeded with 6 default items.');
    }

    if (isLocal) {
      console.log(`✦  Database ready at file:data/pesteh.db (Local Mode)`);
    } else {
      console.log(`✦  Database ready (Turso Cloud Mode)`);
    }
  } catch (err) {
    console.error('⚠  Database initialization failed:', err);
  }
}

// Automatically initialize when required
initDB();

module.exports = db;
