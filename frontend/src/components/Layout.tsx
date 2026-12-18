import { Link, NavLink, Outlet } from 'react-router';

export default function Layout() {
  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">
          Hau Photo
        </Link>
        <nav>
          <NavLink to="/" end>
            Portfolio
          </NavLink>
          <NavLink to="/client">Espace client</NavLink>
          <NavLink to="/contact">Contact</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <span>© {new Date().getFullYear()} Hau Photo — toutes les photos sont protégées par le droit d'auteur.</span>
        <Link to="/confidentialite">Confidentialité &amp; mentions légales</Link>
      </footer>
    </>
  );
}
