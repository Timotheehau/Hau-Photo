import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError, api, type GalleryDetail, type PhotoDto } from '../api';
import PhotoGrid from '../components/PhotoGrid';

const tokenKey = (slug: string) => `hp_gallery_${slug}`;
/** Dernière galerie ouverte dans cet onglet : permet de revenir dessus sans ressaisir le mot de passe. */
const LAST_KEY = 'hp_gallery_last';

/** "Mariage Dupont" → "mariage-dupont" : le client peut taper l'identifiant comme il le lit. */
const toSlug = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export default function ClientGallery() {
  const { slug: routeSlug } = useParams();
  const navigate = useNavigate();
  const [slug, setSlug] = useState(routeSlug ?? '');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(() => (routeSlug ? sessionStorage.getItem(tokenKey(routeSlug)) : null));
  const [gallery, setGallery] = useState<GalleryDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Galerie déjà ouverte dans cet onglet : proposée sur /client sans empêcher d'en ouvrir une autre.
  const [openGallery, setOpenGallery] = useState<string | null>(null);

  // Le jeton suit l'URL : retour arrière, lien "Espace client" ou changement de galerie.
  useEffect(() => {
    const last = sessionStorage.getItem(LAST_KEY);
    setOpenGallery(!routeSlug && last && sessionStorage.getItem(tokenKey(last)) ? last : null);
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
    const target = toSlug(slug);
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
      {openGallery && (
        <div className="card row space-between">
          <span>
            Vous avez déjà accès à la galerie <strong>{openGallery}</strong>.
          </span>
          <Link to={`/client/${openGallery}`} className="button primary">
            Voir mes photos
          </Link>
        </div>
      )}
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
