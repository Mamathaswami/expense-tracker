import { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import { api } from '../api';
import ExpenseForm from '../components/ExpenseForm';
import ExpenseList from '../components/ExpenseList';

export default function Home() {
  const { user, token, logout } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // If the token expired or is invalid, send the user back to login
  function handleAuthError(err) {
    if (err.status === 401) {
      logout();
      return true;
    }
    return false;
  }

  async function loadData() {
    setError('');
    try {
      const [cats, exps] = await Promise.all([
        api('/categories', { token }),
        api('/expenses', { token }),
      ]);
      setCategories(cats);
      setExpenses(exps);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addExpense(body) {
    try {
      await api('/expenses', { method: 'POST', body, token });
      await loadData();
    } catch (err) {
      handleAuthError(err);
      throw err; // the form shows the message
    }
  }

  async function addCategory(name) {
    try {
      const created = await api('/categories', { method: 'POST', body: { name }, token });
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      return created;
    } catch (err) {
      handleAuthError(err);
      throw err;
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <h1>Expense Tracker</h1>
        <div>
          <span className="muted">Hi, {user.name}</span>
          <button className="secondary" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <ExpenseForm categories={categories} onAdd={addExpense} onAddCategory={addCategory} />

      {loading ? <p className="muted">Loading...</p> : <ExpenseList expenses={expenses} />}
    </div>
  );
}