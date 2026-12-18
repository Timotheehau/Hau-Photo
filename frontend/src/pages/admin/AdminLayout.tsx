import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../../auth';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  return (
    <div className="admin">
      <header className="site-header">
        <span className="brand">Administration</span>
        <nav>
          <NavLink to="/admin" end>
            Galeries
          </NavLink>
          {isAdmin && <NavLink to="/admin/messages">Messages</NavLink>}
          {isAdmin && <NavLink to="/admin/users">Utilisateurs</NavLink>}
          <a href="/" target="_blank" rel="noreferrer">
            Voir le site ↗
          </a>
          <button onClick={logout}>Déconnexion</button>
        </nav>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
