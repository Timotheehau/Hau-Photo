import { useNavigate } from 'react-router';

const KEY = 'hp_age_confirmed';

/** Mémorisé pour la session de navigation uniquement (sessionStorage, pas de cookie). */
export const isAgeConfirmed = () => sessionStorage.getItem(KEY) === '1';

export default function AgeGate({ onConfirm }: { onConfirm: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="age-gate">
      <div className="age-gate-card">
        <h2>Avertissement</h2>
        <p>
          Cette galerie présente des photographies de <strong>nu artistique</strong>. Son accès est réservé aux
          personnes <strong>majeures</strong> (18 ans ou plus).
        </p>
        <p className="muted">
          Toutes les personnes photographiées sont majeures et ont consenti à la publication de ces images.
        </p>
        <div className="row">
          <button
            className="primary"
            onClick={() => {
              sessionStorage.setItem(KEY, '1');
              onConfirm();
            }}
          >
            J'ai 18 ans ou plus — entrer
          </button>
          <button onClick={() => navigate('/')}>Quitter</button>
        </div>
      </div>
    </div>
  );
}
