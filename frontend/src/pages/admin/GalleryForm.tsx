import { type FormEvent, useState } from 'react';
import type { AdminGallery } from './types';

export type GalleryPayload = { removePassword?: boolean } & Partial<Omit<AdminGallery, 'id' | 'hasPassword' | 'photos' | 'photoCount' | 'firstOpenedAt' | 'lastOpenedAt' | 'accessSentAt'>> & {
  password?: string;
};

interface Props {
  initial?: AdminGallery;
  submitLabel: string;
  onSubmit: (payload: GalleryPayload) => Promise<void>;
}

const slugify = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function GalleryForm({ initial, submitLabel, onSubmit }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [visibility, setVisibility] = useState<AdminGallery['visibility']>(initial?.visibility ?? 'PUBLIC');
  const [isSensitive, setSensitive] = useState(initial?.isSensitive ?? false);
  const [password, setPassword] = useState('');
  const [removePassword, setRemovePassword] = useState(false);
  const [clientName, setClientName] = useState(initial?.clientName ?? '');
  const [clientEmail, setClientEmail] = useState(initial?.clientEmail ?? '');
  const [expiresAt, setExpiresAt] = useState(initial?.expiresAt?.slice(0, 10) ?? '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaved(false);
    const payload: GalleryPayload = { title, slug, description, visibility, isSensitive };
    if (visibility === 'PRIVATE') {
      Object.assign(payload, {
        clientName: clientName || undefined,
        clientEmail: clientEmail || undefined,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
      });
      if (password) payload.password = password;
      else if (removePassword) payload.removePassword = true;
    }
    try {
      await onSubmit(payload);
      setPassword('');
      setRemovePassword(false);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="form grid-form">
      <label>
        Titre
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!initial) setSlug(slugify(e.target.value));
          }}
          required
          maxLength={120}
        />
      </label>
      <label>
        Identifiant (URL)
        <input value={slug} onChange={(e) => setSlug(e.target.value)} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} />
      </label>
      <label className="span-2">
        Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} />
      </label>
      <label>
        Type
        <select value={visibility} onChange={(e) => setVisibility(e.target.value as AdminGallery['visibility'])}>
          <option value="PUBLIC">Portfolio public</option>
          <option value="PRIVATE">Galerie client privée</option>
        </select>
      </label>
      {visibility === 'PUBLIC' ? (
        <label className="checkbox">
          <input type="checkbox" checked={isSensitive} onChange={(e) => setSensitive(e.target.checked)} />
          <span>Contenu de nu (avertissement 18+)</span>
        </label>
      ) : (
        <>
          <label>
            <span>
              E-mail du client <small className="muted">(il recevra le lien d'accès)</small>
            </span>
            <input type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} required />
          </label>
          <label>
            Nom du client
            <input value={clientName} onChange={(e) => setClientName(e.target.value)} maxLength={120} />
          </label>
          <label>
            <span>
              Mot de passe <small className="muted">(facultatif : protection supplémentaire)</small>
            </span>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={128}
              placeholder={initial?.hasPassword ? 'Défini — laisser vide pour conserver' : 'Aucun'}
              autoComplete="new-password"
            />
          </label>
          {initial?.hasPassword && !password && (
            <label className="checkbox">
              <input type="checkbox" checked={removePassword} onChange={(e) => setRemovePassword(e.target.checked)} />
              <span>Supprimer le mot de passe (accès par e-mail uniquement)</span>
            </label>
          )}
          <label>
            Expire le (RGPD)
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </label>
        </>
      )}
      <div className="span-2 row">
        <button className="primary">{submitLabel}</button>
        {saved && <span className="ok">Enregistré ✓</span>}
        {error && <span className="error">{error}</span>}
      </div>
    </form>
  );
}
