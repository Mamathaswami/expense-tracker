import { useAuth } from '../AuthContext';

export default function Home() {
  const { user, logout } = useAuth();

  return (
    <div className="auth-page">
      <div className="card">
        <h1>Welcome, {user.name}</h1>
        <p>You are logged in. Your expenses will appear here tomorrow.</p>
        <button onClick={logout}>Log out</button>
      </div>
    </div>
  );
}