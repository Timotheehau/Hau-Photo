import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api';
import GalleryForm from './GalleryForm';
import OpenedStatus from './OpenedStatus';
import type { AdminGallery } from './types';

interface ListResponse {
  portfolioPhotoCount: number;
  maxPortfolioPhotos: number;
  galleries: AdminGallery[];
}

export default function Dashboard() {
  const [data, setData] = useState<ListResponse | null>(null);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api<ListResponse>('/admin/galleries', { auth: true }).then(setData);
  }, []);

  if (!data) return <p className="muted">Chargement…</p>;
  const groups = [
    { title: 'Portfolio public', items: data.galleries.filter((g) => g.visibility === 'PUBLIC') },
    { title: 'Galeries clients', items: data.galleries.filter((g) => g.visibility === 'PRIVATE') },
  ];

  return (
    <>
      <div className="row space-between">
        <h1>Galeries</h1>
        <span className="muted">
          Portfolio : {data.portfolioPhotoCount} / {data.maxPortfolioPhotos} photos
        </span>
        <button className="primary" onClick={() => setCreating(!creating)}>
          {creating ? 'Annuler' : '+ Nouvelle galerie'}
        </button>
      </div>

      {creating && (
        <div className="card">
          <GalleryForm
            submitLabel="Créer"
            onSubmit={async (payload) => {
              const g = await api<AdminGallery>('/admin/galleries', { method: 'POST', body: payload, auth: true });
              navigate(`/admin/galleries/${g.id}`);
            }}
          />
        </div>
      )}

      {groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <table className="table">
            <tbody>
              {group.items.map((g) => (
                <tr key={g.id}>
                  <td>
                    <Link to={`/admin/galleries/${g.id}`}>{g.title}</Link> {g.isSensitive && <span className="badge">18+</span>}
                  </td>
                  <td className="muted">/{g.slug}</td>
                  <td>{g.photoCount} photos</td>
                  <td className="muted">
                    {g.clientName ?? ''}
                    {g.expiresAt && ` · expire le ${new Date(g.expiresAt).toLocaleDateString('fr-FR')}`}
                  </td>
                  {g.visibility === 'PRIVATE' && (
                    <td>
                      <OpenedStatus gallery={g} />
                    </td>
                  )}
                </tr>
              ))}
              {!group.items.length && (
                <tr>
                  <td className="muted">Aucune galerie.</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
}
