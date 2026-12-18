import { useCallback, useEffect } from 'react';
import type { PhotoDto } from '../api';

interface Props {
  photos: PhotoDto[];
  index: number;
  onChange: (index: number | null) => void;
  onDownload?: (photo: PhotoDto) => void;
}

export default function Lightbox({ photos, index, onChange, onDownload }: Props) {
  const photo = photos[index];
  const go = useCallback(
    (delta: number) => onChange((index + delta + photos.length) % photos.length),
    [index, photos.length, onChange],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChange(null);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [go, onChange]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" onClick={() => onChange(null)}>
      <img
        src={photo.displayUrl}
        alt={photo.filename}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => !onDownload && e.preventDefault()}
      />
      <button className="lb-btn lb-prev" aria-label="Précédente" onClick={(e) => (e.stopPropagation(), go(-1))}>
        ‹
      </button>
      <button className="lb-btn lb-next" aria-label="Suivante" onClick={(e) => (e.stopPropagation(), go(1))}>
        ›
      </button>
      <div className="lb-bar" onClick={(e) => e.stopPropagation()}>
        <span>
          {index + 1} / {photos.length}
        </span>
        {onDownload && <button onClick={() => onDownload(photo)}>Télécharger l'original</button>}
        <button onClick={() => onChange(null)}>Fermer ✕</button>
      </div>
    </div>
  );
}
