import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, api } from '../../api';
import ClientLogin from './ClientLogin';
import type { ClientMe } from './clientSession';

/** Arrivée depuis le lien e-mail : /client/connexion#<jeton>. */
export default function ClientConnect() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const done = useRef(false); // le lien est à usage unique : ne jamais l'envoyer deux fois (StrictMode)

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const token = hash.slice(1);
    // Retire le jeton de la barre d'adresse et de l'historique.
    window.history.replaceState(null, '', '/client/connexion');
    if (!token) return setError('Lien incomplet.');
    api<ClientMe>('/client/login', { method: 'POST', body: { token } }).then(
      (me) => navigate(me.galleries.length === 1 ? `/client/${me.galleries[0].slug}` : '/client', { replace: true }),
      (e: ApiError) => setError(e.message),
    );
  }, [hash, navigate]);

  if (error) return <ClientLogin notice={error} />;
  return <p className="muted center">Connexion en cours…</p>;
}
