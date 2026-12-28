import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { api, type MessageDto } from '../api';
import { submitOnEnter } from '../chatKeys';
import Thread from '../components/Thread';
import { useSiteInfo } from '../siteInfo';

interface ConversationDto {
  name: string;
  subject: string;
  status: 'OPEN' | 'CLOSED';
  messages: MessageDto[];
}

/** Le jeton est lu dans le fragment d'URL (#…), qui n'est jamais transmis au serveur web. */
export default function Conversation() {
  const { hash } = useLocation();
  const { legal } = useSiteInfo();
  const token = hash.slice(1);
  const [conv, setConv] = useState<ConversationDto | null>(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [erased, setErased] = useState(false);

  const headers = { 'X-Conversation-Token': token };
  const load = useCallback(() => {
    if (!token) return setError('Lien incomplet.');
    api<ConversationDto>('/conversations/me', { headers: { 'X-Conversation-Token': token } }).then(setConv, () =>
      setError('Lien invalide ou conversation supprimée.'),
    );
  }, [token]);

  useEffect(load, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/conversations/me/messages', { method: 'POST', headers, body: { body: reply } });
      setReply('');
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function exportData() {
    const data = await api('/conversations/me/export', { headers });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mes-donnees-hau-photo.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function erase() {
    if (!confirm('Supprimer définitivement cette conversation et toutes vos données ?')) return;
    await api('/conversations/me', { method: 'DELETE', headers });
    setErased(true);
  }

  if (erased) return <p className="center">Vos données ont été supprimées définitivement.</p>;
  if (error && !conv) return <p className="error center">{error}</p>;
  if (!conv) return <p className="muted center">Chargement…</p>;

  return (
    <section className="page narrow">
      <h1>{conv.subject}</h1>
      <Thread
        messages={conv.messages}
        me="PROSPECT"
        names={{ PROSPECT: conv.name, STAFF: legal.name ?? 'Hau Photo' }}
      />
      {conv.status === 'OPEN' ? (
        <form onSubmit={send} className="form">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} required maxLength={5000} rows={4} placeholder="Votre réponse… (Entrée pour envoyer, Maj + Entrée pour aller à la ligne)"
            onKeyDown={submitOnEnter} />
          {error && <p className="error">{error}</p>}
          <button className="primary">Envoyer</button>
        </form>
      ) : (
        <p className="muted">Cette conversation est close.</p>
      )}
      <div className="gdpr-box">
        <h3>Vos données</h3>
        <div className="row">
          <button onClick={exportData}>Exporter mes données (JSON)</button>
          <button className="danger" onClick={erase}>
            Supprimer mes données
          </button>
        </div>
      </div>
    </section>
  );
}
