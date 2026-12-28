import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ApiError, api, type GalleryDetail, type PhotoDto } from '../api';
import PhotoGrid from '../components/PhotoGrid';

const tokenKey = (slug: string) => `hp_gallery_${slug}`;
/** Dernière galerie ouverte dans cet onglet : permet de revenir dessus sans ressaisir le mot de passe. */
const LAST_KEY = 'hp_gallery_last';

export default function ClientGallery() {
  const { slug: routeSlug } = useParams();
  const navigate = useNavigate();
  const [slug, setSlug] = useState(routeSlug ?? '');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(() => (routeSlug ? sessionStorage.getItem(tokenKey(routeSlug)) : null));
  const [gallery, setGallery] = useState<GalleryDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Le jeton suit l'URL : retour arrière, lien "Espace client" ou changement de galerie.
  useEffect(() => {
    if (!routeSlug) {
      const last = sessionStorage.getItem(LAST_KEY);
      if (last && sessionStorage.getItem(tokenKey(last))) {
        navigate(`/client/${last}`, { replace: true });
        return;
      }
    }
    setSlug(routeSlug ?? '');
    setGallery(null);
    setToken(routeSlug ? sessionStorage.getItem(tokenKey(routeSlug)) : null);
  }, [routeSlug, navigate]);

  const headers = useCallback((): Record<string, string> => ({ 'X-Gallery-Token': token ?? '' }), [token]);

  useEffect(() => {
    if (!token || !routeSlug) return;
    api<GalleryDetail>(`/client-galleries/${routeSlug}`, { headers: headers() }).then(setGallery, (e: ApiError) => {
      sessionStorage.removeItem(tokenKey(routeSlug));
      sessionStorage.removeItem(LAST_KEY);
      setToken(null);
      setError(e.status === 401 ? 'Session expirée, saisissez à nouveau le mot de passe.' : e.message);
    });
  }, [token, routeSlug, headers]);

  function leave() {
    if (routeSlug) sessionStorage.removeItem(tokenKey(routeSlug));
    sessionStorage.removeItem(LAST_KEY);
    setToken(null);
    setGallery(null);
    navigate('/client', { replace: true });
  }

  async function unlock(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const target = slug.trim().toLowerCase();
    try {
      const res = await api<{ token: string }>(`/client-galleries/${encodeURIComponent(target)}/unlock`, {
        method: 'POST',
        body: { password },
      });
      sessionStorage.setItem(tokenKey(target), res.token);
      sessionStorage.setItem(LAST_KEY, target);
      setPassword('');
      if (target !== routeSlug) navigate(`/client/${target}`, { replace: true });
      setToken(res.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function download(photo: PhotoDto) {
    const { url } = await api<{ url: string }>(`/client-galleries/${routeSlug}/photos/${photo.id}/download`, {
      headers: headers(),
    });
    window.location.href = url;
  }

  async function downloadAll() {
    const { url } = await api<{ url: string }>(`/client-galleries/${routeSlug}/archive-link`, {
      method: 'POST',
      headers: headers(),
    });
    window.location.href = url;
  }

  if (gallery && token) {
    return (
      <section className="page">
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
            <span className="muted">
              Disponible jusqu'au {new Date(gallery.expiresAt).toLocaleDateString('fr-FR')}
            </span>
          )}
          <button onClick={leave}>Quitter la galerie</button>
        </div>
        <PhotoGrid photos={gallery.photos} onDownload={download} />
      </section>
    );
  }

  return (
    <section className="page narrow">
      <h1>Espace client</h1>
      <p className="muted">Saisissez l'identifiant et le mot de passe de galerie que je vous ai transmis.</p>
      <form onSubmit={unlock} className="form">
        <label>
          Identifiant de la galerie
          <input value={slug} onChange={(e) => setSlug(e.target.value)} required autoComplete="username" />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Vérification…' : 'Accéder à mes photos'}
        </button>
      </form>
    </section>
  );
}
