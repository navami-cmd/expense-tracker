const express = require('express');
const db = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/categories  or  /api/categories?type=income
router.get('/', auth, async (req, res) => {
  try {
    const { type } = req.query;
    let rows;

    if (type) {
      if (type !== 'income' && type !== 'expense') {
        return res.status(400).json({ error: 'Type must be income or expense' });
      }
      [rows] = await db.query(
        'SELECT id, name, type FROM categories WHERE type = ? ORDER BY name',
        [type]
      );
    } else {
      [rows] = await db.query('SELECT id, name, type FROM categories ORDER BY type, name');
    }

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;