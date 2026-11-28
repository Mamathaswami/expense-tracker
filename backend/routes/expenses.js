 const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// Every route below requires a valid token
router.use(auth);

// POST /api/expenses
router.post('/', async (req, res) => {
  const { amount, description, expense_date, category_id } = req.body;

  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) {
    return res.status(400).json({ message: 'Amount must be a positive number' });
  }
  if (expense_date && Number.isNaN(Date.parse(expense_date))) {
    return res.status(400).json({ message: 'Date must be in YYYY-MM-DD format' });
  }

  try {
    // A category must belong to the logged-in user
    if (category_id) {
      const cat = await pool.query(
        'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
        [category_id, req.userId]
      );
      if (cat.rows.length === 0) {
        return res.status(400).json({ message: 'Invalid category' });
      }
    }

    const result = await pool.query(
      `INSERT INTO expenses (user_id, category_id, amount, description, expense_date)
       VALUES ($1, $2, $3, $4, COALESCE($5, CURRENT_DATE))
       RETURNING *`,
      [req.userId, category_id || null, value, description || null, expense_date || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/expenses  (all expenses of the logged-in user)
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT e.id, e.amount, e.description, e.expense_date, e.category_id, c.name AS category_name
       FROM expenses e
       LEFT JOIN categories c ON c.id = e.category_id
       WHERE e.user_id = $1
       ORDER BY e.expense_date DESC, e.id DESC`,
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/expenses/:id
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid expense id' });
  }

  try {
    const result = await pool.query(
      'SELECT * FROM expenses WHERE id = $1 AND user_id = $2',
      [id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;