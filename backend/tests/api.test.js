const request = require('supertest');
const fs = require('fs');
const path = require('path');
const app = require('../app');
const pool = require('../db');

let token;
let otherToken;
let categoryId;
let expenseId;

async function registerAndLogin(email) {
  await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'secret123' });
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'secret123' });
  return res.body.token;
}

beforeAll(async () => {
  await pool.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  await pool.query('TRUNCATE users, categories, expenses RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('Auth', () => {
  test('registers a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Mamatha', email: 'm@test.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe('m@test.com');
    expect(res.body.password_hash).toBeUndefined();
  });

  test('rejects a duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Mamatha', email: 'm@test.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });

  test('rejects a short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'X', email: 'x@test.com', password: '123' });
    expect(res.status).toBe(400);
  });

  test('login returns a token for correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'm@test.com', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    token = res.body.token;
  });

  test('login fails with a wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'm@test.com', password: 'wrongpass' });
    expect(res.status).toBe(401);
  });
});

describe('Expenses', () => {
  test('requires a token', async () => {
    const res = await request(app).get('/api/expenses');
    expect(res.status).toBe(401);
  });

  test('creates a category', async () => {
    const res = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Food' });
    expect(res.status).toBe(201);
    categoryId = res.body.id;
  });

  test('creates an expense', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 250, description: 'Lunch', expense_date: '2026-11-10', category_id: categoryId });
    expect(res.status).toBe(201);
    expect(res.body.amount).toBe('250.00');
    expect(res.body.expense_date).toBe('2026-11-10');
    expenseId = res.body.id;
  });

  test('rejects a negative amount', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: -5 });
    expect(res.status).toBe(400);
  });

  test('rejects a wrong date format', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 10, expense_date: '10-11-2026' });
    expect(res.status).toBe(400);
  });

  test('updates an expense', async () => {
    const res = await request(app)
      .put(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 300, description: 'Lunch with friends', category_id: categoryId });
    expect(res.status).toBe(200);
    expect(res.body.amount).toBe('300.00');
  });

  test('filters by category and date range', async () => {
    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 100, description: 'Misc', expense_date: '2026-11-15' });

    const byCategory = await request(app)
      .get(`/api/expenses?category_id=${categoryId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(byCategory.body).toHaveLength(1);

    const byDate = await request(app)
      .get('/api/expenses?from=2026-11-01&to=2026-11-30')
      .set('Authorization', `Bearer ${token}`);
    expect(byDate.body).toHaveLength(2);
  });

  test('rejects from after to', async () => {
    const res = await request(app)
      .get('/api/expenses?from=2026-11-30&to=2026-11-01')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

describe('Ownership', () => {
  test('another user cannot see, edit or delete my expense', async () => {
    otherToken = await registerAndLogin('other@test.com');

    const list = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(list.body).toEqual([]);

    const put = await request(app)
      .put(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ amount: 1 });
    expect(put.status).toBe(404);

    const del = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(del.status).toBe(404);
  });

  test('another user cannot use my category', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ amount: 10, category_id: categoryId });
    expect(res.status).toBe(400);
  });
});

describe('Summary', () => {
  test('monthly summary totals are correct', async () => {
    const res = await request(app)
      .get('/api/summary/monthly?month=2026-11')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(400); // 300 (updated lunch) + 100 (misc)
    expect(res.body.count).toBe(2);
  });

  test('rejects an invalid month', async () => {
    const res = await request(app)
      .get('/api/summary/monthly?month=2026-13')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

describe('Deleting', () => {
  test('deletes my expense', async () => {
    const del = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    const get = await request(app)
      .get(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(get.status).toBe(404);
  });
});