import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, type PublicGallerySummary } from '../api';

export default function Home() {
  const [galleries, setGalleries] = useState<PublicGallerySummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<PublicGallerySummary[]>('/galleries').then(setGalleries, (e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <section className="hero">
        <h1>Photographie de portrait, d'auteur et de nu artistique</h1>
        <p className="muted">Une sélection de mon travail. Pour un projet ou une question, écrivez-moi.</p>
        <Link to="/contact" className="button primary">
          Me contacter
        </Link>
      </section>

      {error && <p className="error center">{error}</p>}
      {!galleries && !error && <p className="muted center">Chargement…</p>}

      <section className="gallery-cards">
        {galleries?.map((g) => (
          <Link key={g.slug} to={`/galerie/${g.slug}`} className="gallery-card">
            {g.coverUrl ? (
              <img src={g.coverUrl} alt="" loading="lazy" />
            ) : (
              <div className="cover-placeholder">{g.isSensitive ? '18+ · Nu artistique' : ''}</div>
            )}
            <div className="gallery-card-body">
              <h3>
                {g.title} {g.isSensitive && <span className="badge">18+</span>}
              </h3>
              <span className="muted">{g.photoCount} photos</span>
            </div>
          </Link>
        ))}
      </section>
    </>
  );
}
