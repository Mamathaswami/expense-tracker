const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export default function ExpenseList({ expenses }) {
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <div className="panel">
      <h2>Expenses</h2>

      {expenses.length === 0 ? (
        <p className="muted">No expenses yet. Add your first one above.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td>{e.expense_date}</td>
                    <td>{e.description || '-'}</td>
                    <td>{e.category_name || 'Uncategorized'}</td>
                    <td className="num">{money.format(Number(e.amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="total">
            Total: <strong>{money.format(total)}</strong>
          </p>
        </>
      )}
    </div>
  );
}