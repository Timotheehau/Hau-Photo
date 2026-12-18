import { Link } from 'react-router';

export default function NotFound() {
  return (
    <section className="page narrow center">
      <h1>Page introuvable</h1>
      <Link to="/">Retour au portfolio</Link>
    </section>
  );
}
