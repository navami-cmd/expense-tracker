require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/bills', require('./routes/bills'));

// test route to check the database connection
app.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT COUNT(*) AS total FROM categories');
    res.json({ message: 'Backend is running', categories: rows[0].total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log('Server running on port ' + PORT));