require('dotenv').config({ path: '.env.test' });

if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.includes('test')) {
  throw new Error('Refusing to run tests: DATABASE_URL must point to a database with "test" in its name');
}