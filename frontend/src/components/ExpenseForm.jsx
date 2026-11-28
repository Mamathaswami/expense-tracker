import { useState } from 'react';

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

export default function ExpenseForm({ categories, onAdd, onAddCategory }) {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(today());
  const [categoryId, setCategoryId] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onAdd({
        amount,
        description,
        expense_date: date,
        category_id: categoryId || undefined,
      });
      setAmount('');
      setDescription('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCategory() {
    const name = newCategory.trim();
    if (!name) return;
    setError('');
    try {
      const created = await onAddCategory(name);
      setCategoryId(String(created.id));
      setNewCategory('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <h2>Add expense</h2>
      {error && <p className="error">{error}</p>}

      <div className="row">
        <label>
          Amount (₹)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
      </div>

      <label>
        Description
        <input
          value={description}
          maxLength={255}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Lunch"
        />
      </label>

      <label>
        Category
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Uncategorized</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <div className="row">
        <input
          value={newCategory}
          maxLength={50}
          onChange={(e) => setNewCategory(e.target.value)}
          placeholder="New category name"
        />
        <button type="button" className="secondary" onClick={handleAddCategory}>
          Add category
        </button>
      </div>

      <button type="submit" disabled={saving}>
        {saving ? 'Saving...' : 'Add expense'}
      </button>
    </form>
  );
}