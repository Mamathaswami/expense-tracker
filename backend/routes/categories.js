const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.use(auth);

// Returns { error } or { name }
function validateName(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return { error: 'Category name is required' };
  if (name.length > 50) return { error: 'Category name must be 50 characters or fewer' };
  return { name };
}

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ message: 'Invalid category id' });
    return null;
  }
  return id;
}

// GET /api/categories
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name FROM categories WHERE user_id = $1 ORDER BY name',
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/categories
router.post('/', async (req, res) => {
  const { error, name } = validateName(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    const result = await pool.query(
      'INSERT INTO categories (user_id, name) VALUES ($1, $2) RETURNING id, name',
      [req.userId, name]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Category already exists' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/categories/:id
router.put('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const { error, name } = validateName(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    const result = await pool.query(
      'UPDATE categories SET name = $1 WHERE id = $2 AND user_id = $3 RETURNING id, name',
      [name, id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Category already exists' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/categories/:id
// Expenses in this category are kept; their category becomes empty (ON DELETE SET NULL)
router.delete('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json({ message: 'Category deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;