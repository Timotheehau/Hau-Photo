import type { MessageDto } from '../api';

export default function Thread({ messages, me }: { messages: MessageDto[]; me: MessageDto['author'] }) {
  return (
    <ol className="thread">
      {messages.map((m) => (
        <li key={m.id} className={m.author === me ? 'mine' : 'theirs'}>
          <p>{m.body}</p>
          <time>{new Date(m.createdAt).toLocaleString('fr-FR')}</time>
        </li>
      ))}
    </ol>
  );
}
