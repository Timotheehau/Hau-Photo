import type { MessageDto } from '../api';

type Author = MessageDto['author'];

interface Props {
  messages: MessageDto[];
  /** Auteur du point de vue duquel on lit : ses messages sont à droite. */
  me: Author;
  /** Nom affiché pour chaque côté de la conversation. */
  names: Record<Author, string>;
}

const dayKey = (d: Date) => d.toDateString();

function dayLabel(d: Date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return "Aujourd'hui";
  if (dayKey(d) === dayKey(yesterday)) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** Fil de discussion façon messagerie de téléphone : bulles groupées par expéditeur et par jour. */
export default function Thread({ messages, me, names }: Props) {
  return (
    <ol className="thread">
      {messages.map((m, i) => {
        const date = new Date(m.createdAt);
        const prev = messages[i - 1];
        const next = messages[i + 1];
        const newDay = !prev || dayKey(new Date(prev.createdAt)) !== dayKey(date);
        // Une "série" = messages consécutifs du même auteur le même jour.
        const startsGroup = newDay || prev?.author !== m.author;
        const endsGroup = !next || next.author !== m.author || dayKey(new Date(next.createdAt)) !== dayKey(date);
        const mine = m.author === me;
        const name = mine ? 'Vous' : names[m.author];

        return (
          <li key={m.id} className="thread-row-wrap">
            {newDay && (
              <div className="thread-day" role="separator">
                {dayLabel(date)}
              </div>
            )}
            <div className={`thread-row ${mine ? 'mine' : 'theirs'} ${endsGroup ? 'group-end' : ''}`}>
              {!mine && (
                <span className={`avatar ${endsGroup ? '' : 'avatar-hidden'}`} aria-hidden="true">
                  {initials(names[m.author])}
                </span>
              )}
              <div className="bubble-col">
                {startsGroup && <span className="thread-author">{name}</span>}
                <div className="bubble">
                  <p>{m.body}</p>
                  <time dateTime={m.createdAt}>
                    {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    {mine && m.readAt && <span title={`Lu le ${new Date(m.readAt).toLocaleString('fr-FR')}`}> · Lu</span>}
                  </time>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
