import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api';
import ClientLogin from './ClientLogin';
import { type ClientMe, clientLogout } from './clientSession';

/** /client : "Mes galeries" si le client est connecté, sinon le formulaire de connexion. */
export default function ClientHome() {
  const navigate = useNavigate();
  const [me, setMe] = useState<ClientMe | null | undefined>(undefined);

  useEffect(() => {
    api<ClientMe>('/client/me').then(setMe, () => setMe(null));
  }, []);

  if (me === undefined) return <p className="muted center">Chargement…</p>;
  if (!me) return <ClientLogin />;

  return (
    <section className="page">
      <div className="row space-between">
        <h1>Mes galeries</h1>
        <span className="muted">
          {me.email}{' '}
          <button
            onClick={async () => {
              await clientLogout();
              setMe(null);
              navigate('/client', { replace: true });
            }}
          >
            Se déconnecter
          </button>
        </span>
      </div>
      {!me.galleries.length && <p className="muted">Aucune galerie disponible pour le moment.</p>}
      <div className="gallery-cards flush">
        {me.galleries.map((g) => (
          <Link key={g.slug} to={`/client/${g.slug}`} className="gallery-card">
            {g.coverUrl ? <img src={g.coverUrl} alt="" loading="lazy" /> : <div className="cover-placeholder" />}
            <div className="gallery-card-body">
              <h3>{g.title}</h3>
              <span className="muted">{g.photoCount} photos</span>
            </div>
            {g.expiresAt && (
              <p className="muted card-note">
                Disponible jusqu'au {new Date(g.expiresAt).toLocaleDateString('fr-FR')}
              </p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
