import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, type MessageDto } from '../../api';
import { submitOnEnter } from '../../chatKeys';
import Thread from '../../components/Thread';
import { UNREAD_REFRESH_EVENT } from './AdminLayout';

interface ConversationSummary {
  id: string;
  name: string;
  email: string;
  subject: string;
  status: 'OPEN' | 'CLOSED';
  lastActivityAt: string;
  unread: number;
}

interface ConversationDetail extends Omit<ConversationSummary, 'unread'> {
  consentAt: string;
  messages: MessageDto[];
}

export default function Inbox() {
  const [list, setList] = useState<ConversationSummary[]>([]);
  const [current, setCurrent] = useState<ConversationDetail | null>(null);
  const [reply, setReply] = useState('');

  const loadList = useCallback(async () => {
    setList(await api<ConversationSummary[]>('/admin/conversations', { auth: true }));
    window.dispatchEvent(new Event(UNREAD_REFRESH_EVENT));
  }, []);
  const open = useCallback(
    async (id: string) => {
      setCurrent(await api<ConversationDetail>(`/admin/conversations/${id}`, { auth: true }));
      loadList();
    },
    [loadList],
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!current) return;
    await api(`/admin/conversations/${current.id}/messages`, { method: 'POST', body: { body: reply }, auth: true });
    setReply('');
    open(current.id);
  }

  async function toggleStatus() {
    if (!current) return;
    const status = current.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    await api(`/admin/conversations/${current.id}`, { method: 'PATCH', body: { status }, auth: true });
    open(current.id);
  }

  async function remove() {
    if (!current || !confirm('Supprimer définitivement cette conversation ?')) return;
    await api(`/admin/conversations/${current.id}`, { method: 'DELETE', auth: true });
    setCurrent(null);
    loadList();
  }

  return (
    <div className="inbox">
      <aside>
        <h2>Messages</h2>
        {!list.length && <p className="muted">Aucun message.</p>}
        <ul>
          {list.map((c) => (
            <li key={c.id} className={current?.id === c.id ? 'active' : ''}>
              <button onClick={() => open(c.id)} className="conv-item">
                <span className="avatar" aria-hidden="true">
                  {c.name.trim().charAt(0).toUpperCase() || '?'}
                </span>
                <span className="conv-text">
                  <span className="conv-top">
                    <strong>{c.name}</strong>
                    <time className="muted">{new Date(c.lastActivityAt).toLocaleDateString('fr-FR')}</time>
                  </span>
                  <span className="conv-subject">
                    {c.subject}
                    {c.status === 'CLOSED' && <span className="muted"> · close</span>}
                  </span>
                </span>
                {c.unread > 0 && <span className="badge badge-alert">{c.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section>
        {current ? (
          <>
            <div className="row space-between">
              <div>
                <h2>{current.subject}</h2>
                <p className="muted">
                  {current.name} &lt;{current.email}&gt; · consentement le{' '}
                  {new Date(current.consentAt).toLocaleString('fr-FR')}
                </p>
              </div>
              <div className="row">
                <button onClick={toggleStatus}>{current.status === 'OPEN' ? 'Clore' : 'Rouvrir'}</button>
                <button className="danger" onClick={remove}>
                  Supprimer
                </button>
              </div>
            </div>
            <Thread messages={current.messages} me="STAFF" names={{ PROSPECT: current.name, STAFF: 'Vous' }} />
            <form onSubmit={send} className="form">
              <textarea value={reply} onChange={(e) => setReply(e.target.value)} required rows={4} maxLength={5000} placeholder="Votre réponse… (Entrée pour envoyer, Maj + Entrée pour aller à la ligne)"
            onKeyDown={submitOnEnter} />
              <button className="primary">Répondre</button>
            </form>
          </>
        ) : (
          <p className="muted">Sélectionnez une conversation.</p>
        )}
      </section>
    </div>
  );
}
