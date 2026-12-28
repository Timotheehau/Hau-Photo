import { type ChangeEvent, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, type PhotoDto } from '../../api';
import { useAuth } from '../../auth';
import GalleryForm from './GalleryForm';
import OpenedStatus from './OpenedStatus';
import type { AdminGallery } from './types';

export default function GalleryEditor() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [gallery, setGallery] = useState<AdminGallery | null>(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const isAdmin = user?.role === 'ADMIN';

  const load = useCallback(() => api<AdminGallery>(`/admin/galleries/${id}`, { auth: true }).then(setGallery), [id]);
  useEffect(() => {
    load();
  }, [load]);

  /** Envoi séquentiel, une photo par requête : la mémoire du serveur reste maîtrisée. */
  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    setError('');
    for (const [i, file] of files.entries()) {
      setProgress(`Envoi ${i + 1}/${files.length} : ${file.name}`);
      const body = new FormData();
      body.append('file', file);
      try {
        await api(`/admin/galleries/${id}/photos`, { method: 'POST', body, auth: true });
      } catch (err) {
        setError(`${file.name} : ${(err as Error).message}`);
        break;
      }
    }
    setProgress('');
    load();
  }

  async function move(index: number, delta: number) {
    const photos = [...(gallery?.photos ?? [])];
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    [photos[index], photos[target]] = [photos[target], photos[index]];
    setGallery({ ...gallery!, photos });
    await api(`/admin/galleries/${id}/photos/order`, {
      method: 'PUT',
      body: { photoIds: photos.map((p) => p.id) },
      auth: true,
    });
  }

  async function removePhoto(photo: PhotoDto) {
    if (!confirm(`Supprimer ${photo.filename} ?`)) return;
    await api(`/admin/photos/${photo.id}`, { method: 'DELETE', auth: true });
    load();
  }

  async function removeGallery() {
    if (!confirm('Supprimer définitivement cette galerie et toutes ses photos ?')) return;
    await api(`/admin/galleries/${id}`, { method: 'DELETE', auth: true });
    navigate('/admin');
  }

  if (!gallery) return <p className="muted">Chargement…</p>;
  const publicLink =
    gallery.visibility === 'PUBLIC'
      ? `${location.origin}/galerie/${gallery.slug}`
      : `${location.origin}/client/${gallery.slug}`;

  return (
    <>
      <div className="row space-between">
        <h1>{gallery.title}</h1>
        <a href={publicLink} target="_blank" rel="noreferrer">
          {publicLink} ↗
        </a>
      </div>
      {gallery.visibility === 'PRIVATE' && (
        <div className="card access-card">
          <h3>Accès client</h3>
          <p>
            Lien à envoyer : <code>{publicLink}</code>{' '}
            <button onClick={() => navigator.clipboard.writeText(publicLink)}>Copier</button>
          </p>
          <p>
            Identifiant : <code>{gallery.slug}</code> · Mot de passe : celui défini ci-dessous (non affichable, il est
            chiffré). Transmettez-le par un autre canal que le lien (SMS, oral…).
          </p>
          <OpenedStatus gallery={gallery} detailed />
        </div>
      )}

      <div className="card">
        <GalleryForm
          key={gallery.id}
          initial={gallery}
          submitLabel="Enregistrer"
          onSubmit={async (payload) => {
            setGallery(await api<AdminGallery>(`/admin/galleries/${id}`, { method: 'PATCH', body: payload, auth: true }));
          }}
        />
      </div>

      <div className="row space-between">
        <h2>Photos ({gallery.photos?.length ?? 0})</h2>
        <label className="button primary">
          + Ajouter des photos
          <input type="file" accept="image/jpeg,image/png,image/webp,image/tiff" multiple hidden onChange={upload} disabled={!!progress} />
        </label>
      </div>
      {progress && <p className="muted">{progress}</p>}
      {error && <p className="error">{error}</p>}

      <div className="admin-photos">
        {gallery.photos?.map((p, i) => (
          <figure key={p.id}>
            <img src={p.thumbUrl} alt={p.filename} loading="lazy" />
            <figcaption>
              <button onClick={() => move(i, -1)} aria-label="Avancer">←</button>
              <button onClick={() => move(i, 1)} aria-label="Reculer">→</button>
              {isAdmin && (
                <button className="danger" onClick={() => removePhoto(p)} aria-label="Supprimer">
                  ✕
                </button>
              )}
            </figcaption>
          </figure>
        ))}
      </div>

      {isAdmin && (
        <div className="danger-zone">
          <button className="danger" onClick={removeGallery}>
            Supprimer la galerie
          </button>
        </div>
      )}
    </>
  );
}
