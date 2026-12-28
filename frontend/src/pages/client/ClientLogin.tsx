import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api';

export const galleryTokenKey = (slug: string) => `hp_gallery_${slug}`;

/** "Mariage Dupont" → "mariage-dupont" : l'identifiant peut être tapé comme on le lit. */
const toSlug = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Connexion client : lien par e-mail (principal) ou identifiant + mot de passe (si le photographe en a défini un). */
export default function ClientLogin({ defaultSlug = '', notice }: { defaultSlug?: string; notice?: string }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const [slug, setSlug] = useState(defaultSlug);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function requestLink(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<{ message: string }>('/client/login-link', { method: 'POST', body: { email } });
      setSent(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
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
      sessionStorage.setItem(galleryTokenKey(target), res.token);
      navigate(`/client/${target}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page narrow">
      <h1>Espace client</h1>
      {notice && <p className="error">{notice}</p>}

      {sent ? (
        <div className="card">
          <p>📬 {sent}</p>
          <p className="muted">Pensez à vérifier vos courriers indésirables. Le lien est valable 30 minutes.</p>
          <button onClick={() => setSent('')}>Utiliser une autre adresse</button>
        </div>
      ) : (
        <form onSubmit={requestLink} className="form">
          <p className="muted">
            Saisissez l'adresse e-mail communiquée lors de votre séance : vous recevrez un lien pour accéder à toutes vos
            galeries, sans mot de passe.
          </p>
          <label>
            Votre e-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? 'Envoi…' : 'Recevoir mon lien de connexion'}
          </button>
        </form>
      )}

      <details className="alt-login">
        <summary>J'ai un identifiant et un mot de passe de galerie</summary>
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
          <button className="primary" disabled={busy}>
            Accéder à mes photos
          </button>
        </form>
      </details>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
