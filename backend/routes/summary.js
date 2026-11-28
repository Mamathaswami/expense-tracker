const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.use(auth);

const pad = (n) => String(n).padStart(2, '0');

// GET /api/summary/monthly?month=2026-11  (defaults to the current month)
router.get('/monthly', async (req, res) => {
  const now = new Date();
  const month = req.query.month || `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ message: 'month must be in YYYY-MM format' });
  }

  const [year, mon] = month.split('-').map(Number);
  const start = `${month}-01`;
  const end = mon === 12 ? `${year + 1}-01-01` : `${year}-${pad(mon + 1)}-01`;

  try {
    const totalResult = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*)::int AS count
       FROM expenses
       WHERE user_id = $1 AND expense_date >= $2 AND expense_date < $3`,
      [req.userId, start, end]
    );

    const categoryResult = await pool.query(
      `SELECT e.category_id,
              COALESCE(c.name, 'Uncategorized') AS category_name,
              SUM(e.amount) AS total,
              COUNT(*)::int AS count
       FROM expenses e
       LEFT JOIN categories c ON c.id = e.category_id
       WHERE e.user_id = $1 AND e.expense_date >= $2 AND e.expense_date < $3
       GROUP BY e.category_id, c.name
       ORDER BY total DESC`,
      [req.userId, start, end]
    );

    res.json({
      month,
      total: Number(totalResult.rows[0].total),
      count: totalResult.rows[0].count,
      by_category: categoryResult.rows.map((r) => ({
        category_id: r.category_id,
        category_name: r.category_name,
        total: Number(r.total),
        count: r.count,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/summary/yearly?year=2026  (total for each of the 12 months)
router.get('/yearly', async (req, res) => {
  const year = req.query.year || String(new Date().getFullYear());

  if (!/^\d{4}$/.test(year)) {
    return res.status(400).json({ message: 'year must be in YYYY format' });
  }

  try {
    const result = await pool.query(
      `SELECT to_char(expense_date, 'YYYY-MM') AS month, SUM(amount) AS total
       FROM expenses
       WHERE user_id = $1 AND expense_date >= $2 AND expense_date < $3
       GROUP BY 1
       ORDER BY 1`,
      [req.userId, `${year}-01-01`, `${Number(year) + 1}-01-01`]
    );

    // Fill months with no expenses so the chart always has 12 bars
    const totals = {};
    result.rows.forEach((r) => { totals[r.month] = Number(r.total); });

    const months = [];
    for (let m = 1; m <= 12; m++) {
      const key = `${year}-${pad(m)}`;
      months.push({ month: key, total: totals[key] || 0 });
    }

    res.json({ year: Number(year), months });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;