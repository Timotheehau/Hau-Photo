import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { api } from '../../api';
import { useAuth } from '../../auth';

/** Événement émis par la boîte de réception quand des messages viennent d'être lus. */
export const UNREAD_REFRESH_EVENT = 'hp:unread-refresh';
const POLL_MS = 60_000;

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;
    const refresh = () => {
      // Pas d'appel inutile quand l'onglet est en arrière-plan.
      if (document.visibilityState === 'hidden') return;
      api<{ unread: number }>('/admin/conversations/unread-count', { auth: true }).then(
        (r) => setUnread(r.unread),
        () => undefined,
      );
    };
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    window.addEventListener(UNREAD_REFRESH_EVENT, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener(UNREAD_REFRESH_EVENT, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [isAdmin]);

  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) Administration — Hau Photo` : 'Administration — Hau Photo';
  }, [unread]);

  return (
    <div className="admin">
      <header className="site-header">
        <span className="brand">Administration</span>
        <nav>
          <NavLink to="/admin" end>
            Galeries
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin/messages">
              Messages{' '}
              {unread > 0 && (
                <span className="badge badge-alert" aria-label={`${unread} message(s) non lu(s)`}>
                  {unread}
                </span>
              )}
            </NavLink>
          )}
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
