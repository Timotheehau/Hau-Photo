import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import { useSiteInfo } from '../siteInfo';

export default function Contact() {
  const { retention } = useSiteInfo();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '', website: '' });
  const [consent, setConsent] = useState(false);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<{ accessToken: string }>('/conversations', {
        method: 'POST',
        body: { ...form, consent },
      });
      setLink(`${window.location.origin}/messages#${res.accessToken}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (link) {
    return (
      <section className="page narrow">
        <h1>Message envoyé ✓</h1>
        <p>Je vous réponds au plus vite. Votre réponse sera consultable via ce lien personnel :</p>
        <div className="secret-link">
          <code>{link}</code>
          <button onClick={() => navigator.clipboard.writeText(link)}>Copier</button>
        </div>
        <p className="muted">
          Conservez-le (favori, note…) et ne le partagez pas : il donne accès à notre échange. Il vous a aussi été
          envoyé par e-mail si les notifications sont actives.
        </p>
        <a className="button primary" href={link}>
          Ouvrir la conversation
        </a>
      </section>
    );
  }

  return (
    <section className="page narrow">
      <h1>Contact</h1>
      <p className="muted">Une question, un projet de séance ? Votre message reste privé entre nous.</p>
      <form onSubmit={submit} className="form">
        <label>
          Nom
          <input value={form.name} onChange={set('name')} required minLength={2} maxLength={100} autoComplete="name" />
        </label>
        <label>
          E-mail
          <input type="email" value={form.email} onChange={set('email')} required maxLength={254} autoComplete="email" />
        </label>
        <label>
          Sujet
          <input value={form.subject} onChange={set('subject')} required minLength={2} maxLength={150} />
        </label>
        <label>
          Message
          <textarea value={form.message} onChange={set('message')} required minLength={2} maxLength={5000} rows={7} />
        </label>
        {/* Champ piège anti-robots, invisible pour les humains */}
        <input className="hp-field" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} aria-hidden="true" />
        <label className="checkbox">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
          <span>
            J'accepte que mes données (nom, e-mail, messages) soient utilisées uniquement pour répondre à ma demande et
            conservées {retention.conversationMonths} mois maximum après notre dernier échange. Voir la{' '}
            <Link to="/confidentialite">politique de confidentialité</Link>.
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy || !consent}>
          {busy ? 'Envoi…' : 'Envoyer'}
        </button>
      </form>
    </section>
  );
}
