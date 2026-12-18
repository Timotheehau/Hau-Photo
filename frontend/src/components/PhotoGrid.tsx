import { useState } from 'react';
import type { PhotoDto } from '../api';
import Lightbox from './Lightbox';

interface Props {
  photos: PhotoDto[];
  onDownload?: (photo: PhotoDto) => void;
}

export default function PhotoGrid({ photos, onDownload }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return <p className="muted center">Aucune photo pour le moment.</p>;
  return (
    <>
      <div className="masonry">
        {photos.map((p, i) => (
          <button key={p.id} className="masonry-item" onClick={() => setOpen(i)}>
            <img
              src={p.thumbUrl}
              alt={p.filename}
              width={p.width}
              height={p.height}
              loading="lazy"
              onContextMenu={(e) => !onDownload && e.preventDefault()}
            />
          </button>
        ))}
      </div>
      {open !== null && <Lightbox photos={photos} index={open} onChange={setOpen} onDownload={onDownload} />}
    </>
  );
}
