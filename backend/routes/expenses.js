const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// Every route below requires a valid token
router.use(auth);

const MAX_AMOUNT = 99999999.99; // NUMERIC(10,2) limit

// Validates the body for create and update. Returns { error } or { data }.
function validateExpense(body) {
  const { amount, description, expense_date, category_id } = body;

  const value = Number(amount);
  if (amount === undefined || amount === null || amount === '' || !Number.isFinite(value) || value <= 0) {
    return { error: 'Amount must be a positive number' };
  }
  if (value > MAX_AMOUNT) {
    return { error: 'Amount is too large' };
  }
  if (description && String(description).length > 255) {
    return { error: 'Description must be 255 characters or fewer' };
  }
  if (expense_date) {
    const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(expense_date) && !Number.isNaN(Date.parse(expense_date));
    if (!validFormat) {
      return { error: 'Date must be in YYYY-MM-DD format' };
    }
  }
  if (category_id !== undefined && category_id !== null && !Number.isInteger(Number(category_id))) {
    return { error: 'Invalid category' };
  }

  return {
    data: {
      amount: value,
      description: description || null,
      expense_date: expense_date || null,
      category_id: category_id ? Number(category_id) : null,
    },
  };
}

// Returns true if the category belongs to this user (or no category was given)
async function categoryBelongsToUser(categoryId, userId) {
  if (!categoryId) return true;
  const result = await pool.query(
    'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
    [categoryId, userId]
  );
  return result.rows.length > 0;
}

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ message: 'Invalid expense id' });
    return null;
  }
  return id;
}

// POST /api/expenses
router.post('/', async (req, res) => {
  const { error, data } = validateExpense(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    if (!(await categoryBelongsToUser(data.category_id, req.userId))) {
      return res.status(400).json({ message: 'Invalid category' });
    }

    const result = await pool.query(
      `INSERT INTO expenses (user_id, category_id, amount, description, expense_date)
       VALUES ($1, $2, $3, $4, COALESCE($5, CURRENT_DATE))
       RETURNING *`,
      [req.userId, data.category_id, data.amount, data.description, data.expense_date]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/expenses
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
  const id = parseId(req, res);
  if (id === null) return;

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

// PUT /api/expenses/:id
router.put('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const { error, data } = validateExpense(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    if (!(await categoryBelongsToUser(data.category_id, req.userId))) {
      return res.status(400).json({ message: 'Invalid category' });
    }

    const result = await pool.query(
      `UPDATE expenses
       SET amount = $1, description = $2, category_id = $3,
           expense_date = COALESCE($4, expense_date)
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [data.amount, data.description, data.category_id, data.expense_date, id, req.userId]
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

// DELETE /api/expenses/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  try {
    const result = await pool.query(
      'DELETE FROM expenses WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;