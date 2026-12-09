const express = require('express');
const db = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// POST /api/transactions
router.post('/', auth, async (req, res) => {
  try {
    const { amount, category_id, type, date, remarks } = req.body;

    if (!amount || !category_id || !type || !date) {
      return res.status(400).json({ error: 'Amount, category, type and date are required' });
    }
    if (type !== 'income' && type !== 'expense') {
      return res.status(400).json({ error: 'Type must be income or expense' });
    }
    if (isNaN(amount) || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Amount must be a number greater than 0' });
    }

    const [cats] = await db.query('SELECT type FROM categories WHERE id = ?', [category_id]);
    if (cats.length === 0) {
      return res.status(400).json({ error: 'Category not found' });
    }
    if (cats[0].type !== type) {
      return res.status(400).json({ error: 'Category does not match the transaction type' });
    }

    await db.query(
      'INSERT INTO transactions (user_id, category_id, amount, type, date, remarks) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, category_id, amount, type, date, remarks || null]
    );

    res.status(201).json({ message: 'Transaction added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/transactions  (only the logged in user's transactions)
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT t.id, t.amount, t.type, t.date, t.remarks, c.name AS category
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?
       ORDER BY t.date DESC, t.id DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;