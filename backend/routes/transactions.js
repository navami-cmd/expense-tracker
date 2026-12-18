const express = require('express');
const db = require('../db');
const auth = require('../middleware/auth');
const { cleanItems } = require('../utils/items');

const router = express.Router();

// checks the data, returns an error message or null if everything is fine
async function validate(body) {
  const { amount, category_id, type, date } = body;

  if (!amount || !category_id || !type || !date) {
    return 'Amount, category, type and date are required';
  }
  if (type !== 'income' && type !== 'expense') {
    return 'Type must be income or expense';
  }
  if (isNaN(amount) || Number(amount) <= 0) {
    return 'Amount must be a number greater than 0';
  }

  const [cats] = await db.query('SELECT type FROM categories WHERE id = ?', [category_id]);
  if (cats.length === 0) return 'Category not found';
  if (cats[0].type !== type) return 'Category does not match the transaction type';

  return null;
}

// POST /api/transactions  (items are optional, they come from a bill)
router.post('/', auth, async (req, res) => {
  let conn;
  try {
    const problem = await validate(req.body);
    if (problem) return res.status(400).json({ error: problem });

    const { amount, category_id, type, date, remarks } = req.body;
    const items = cleanItems(req.body.items);

    // the transaction and its items are saved together, or not at all
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [result] = await conn.query(
      'INSERT INTO transactions (user_id, category_id, amount, type, date, remarks) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, category_id, amount, type, date, remarks || null]
    );

    for (const it of items) {
      await conn.query(
        'INSERT INTO bill_items (transaction_id, name, quantity, price) VALUES (?, ?, ?, ?)',
        [result.insertId, it.name, it.quantity, it.price]
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Transaction added' });
  } catch (err) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    if (conn) conn.release();
  }
});

// GET /api/transactions  (only the logged in user's transactions)
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT t.id, t.amount, t.type, t.date, t.remarks, t.category_id, c.name AS category,
              (SELECT COUNT(*) FROM bill_items b WHERE b.transaction_id = t.id) AS item_count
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

// GET /api/transactions/:id/items  (the itemwise breakdown of one transaction)
router.get('/:id/items', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT b.id, b.name, b.quantity, b.price
       FROM bill_items b
       JOIN transactions t ON b.transaction_id = t.id
       WHERE t.id = ? AND t.user_id = ?
       ORDER BY b.id`,
      [req.params.id, req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/transactions/:id
router.put('/:id', auth, async (req, res) => {
  try {
    const problem = await validate(req.body);
    if (problem) return res.status(400).json({ error: problem });

    const { amount, category_id, type, date, remarks } = req.body;
    const [result] = await db.query(
      `UPDATE transactions
       SET amount = ?, category_id = ?, type = ?, date = ?, remarks = ?
       WHERE id = ? AND user_id = ?`,
      [amount, category_id, type, date, remarks || null, req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    res.json({ message: 'Transaction updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/transactions/:id  (its items are deleted automatically)
router.delete('/:id', auth, async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM transactions WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    res.json({ message: 'Transaction deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;