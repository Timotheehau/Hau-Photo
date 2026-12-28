import { useState } from 'react';
import { api } from '../../api';
import OpenedStatus from './OpenedStatus';
import type { AdminGallery } from './types';

const fmt = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Envoi de l'accès au client et suivi : envoyé ? ouvert ? */
export default function AccessCard({ gallery, link, onSent }: { gallery: AdminGallery; link: string; onSent: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const photoCount = gallery.photos?.length ?? 0;

  async function send() {
    const verb = gallery.accessSentAt ? 'Renvoyer' : 'Envoyer';
    if (!confirm(`${verb} le lien d'accès à ${gallery.clientEmail} ?\n\nVérifiez bien l'adresse : ce lien donne accès aux photos.`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api<{ sentTo: string }>(`/admin/galleries/${gallery.id}/send-access`, { method: 'POST', auth: true });
      setMessage(`E-mail envoyé à ${res.sentTo} ✓`);
      onSent();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card access-card">
      <h3>Accès client</h3>
      <p>
        <strong>{gallery.clientEmail ?? 'Aucun e-mail'}</strong>
        {gallery.clientName && <span className="muted"> · {gallery.clientName}</span>}
      </p>
      <div className="row">
        <button className="primary" onClick={send} disabled={busy || !gallery.clientEmail || photoCount === 0}>
          {busy ? 'Envoi…' : gallery.accessSentAt ? "Renvoyer l'accès" : "Envoyer l'accès au client"}
        </button>
        {gallery.accessSentAt && <span className="muted">Envoyé le {fmt(gallery.accessSentAt)}</span>}
        {photoCount === 0 && <span className="muted">Ajoutez des photos avant d'envoyer l'accès.</span>}
      </div>
      {message && <p className="ok">{message}</p>}
      {error && <p className="error">{error}</p>}
      <p>
        <OpenedStatus gallery={gallery} detailed />
      </p>
      <p className="muted">
        Le client reçoit un lien de connexion (valable 7 jours, à usage unique). Il peut ensuite en redemander un à tout
        moment sur /client avec son e-mail, et y retrouve toutes ses galeries.
        {gallery.hasPassword && (
          <>
            {' '}
            Accès de secours : identifiant <code>{gallery.slug}</code> + mot de passe, via <code>{link}</code>.
          </>
        )}
      </p>
    </div>
  );
}
