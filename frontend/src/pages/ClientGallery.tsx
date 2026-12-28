import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError, api, type GalleryDetail, type PhotoDto } from '../api';
import PhotoGrid from '../components/PhotoGrid';
import ClientLogin, { galleryTokenKey } from './client/ClientLogin';
import { clientLogout } from './client/clientSession';

/**
 * Galerie client. Accès par la session e-mail (cookie httpOnly, envoyé automatiquement)
 * ou par le jeton obtenu avec le mot de passe (en-tête X-Gallery-Token).
 */
export default function ClientGallery() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [gallery, setGallery] = useState<GalleryDetail | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState('');

  const headers = useCallback((): Record<string, string> => {
    const token = sessionStorage.getItem(galleryTokenKey(slug));
    return token ? { 'X-Gallery-Token': token } : {};
  }, [slug]);

  useEffect(() => {
    setGallery(null);
    setNeedsLogin(false);
    api<GalleryDetail>(`/client-galleries/${encodeURIComponent(slug)}`, { headers: headers() }).then(
      setGallery,
      (e: ApiError) => {
        sessionStorage.removeItem(galleryTokenKey(slug));
        if (e.status === 401) setNeedsLogin(true);
        else setError(e.message);
      },
    );
  }, [slug, headers]);

  async function download(photo: PhotoDto) {
    const { url } = await api<{ url: string }>(`/client-galleries/${slug}/photos/${photo.id}/download`, {
      headers: headers(),
    });
    window.location.href = url;
  }

  async function downloadAll() {
    const { url } = await api<{ url: string }>(`/client-galleries/${slug}/archive-link`, {
      method: 'POST',
      headers: headers(),
    });
    window.location.href = url;
  }

  async function logout() {
    await clientLogout();
    navigate('/client', { replace: true });
  }

  if (needsLogin) return <ClientLogin defaultSlug={slug} />;
  if (error) return <p className="error center">{error}</p>;
  if (!gallery) return <p className="muted center">Chargement…</p>;

  return (
    <section className="page">
      <p>
        <Link to="/client">← Mes galeries</Link>
      </p>
      <h1>{gallery.title}</h1>
      {gallery.clientName && <p>Bonjour {gallery.clientName} 👋</p>}
      {gallery.description && <p className="muted">{gallery.description}</p>}
      <div className="row toolbar">
        <span className="muted">{gallery.photos.length} photos</span>
        {gallery.photos.length > 0 && (
          <button className="primary" onClick={downloadAll}>
            Tout télécharger (ZIP)
          </button>
        )}
        {gallery.expiresAt && (
          <span className="muted">Disponible jusqu'au {new Date(gallery.expiresAt).toLocaleDateString('fr-FR')}</span>
        )}
        <button onClick={logout}>Se déconnecter</button>
      </div>
      <PhotoGrid photos={gallery.photos} onDownload={download} />
    </section>
  );
}
