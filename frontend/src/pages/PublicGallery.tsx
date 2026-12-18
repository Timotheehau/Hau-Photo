import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { ApiError, api, type GalleryDetail } from '../api';
import AgeGate, { isAgeConfirmed } from '../components/AgeGate';
import PhotoGrid from '../components/PhotoGrid';

export default function PublicGallery() {
  const { slug = '' } = useParams();
  const [gallery, setGallery] = useState<GalleryDetail | null>(null);
  const [needsAge, setNeedsAge] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    // L'API refuse de renvoyer une galerie sensible sans cette confirmation explicite.
    const headers: Record<string, string> = isAgeConfirmed() ? { 'X-Age-Confirmed': 'true' } : {};
    api<GalleryDetail>(`/galleries/${encodeURIComponent(slug)}`, { headers }).then(
      (g) => {
        setGallery(g);
        setNeedsAge(false);
      },
      (e: ApiError) => (e.code === 'AGE_CONFIRMATION_REQUIRED' ? setNeedsAge(true) : setError(e.message)),
    );
  }, [slug]);

  useEffect(load, [load]);

  if (needsAge) return <AgeGate onConfirm={load} />;
  if (error) return <p className="error center">{error}</p>;
  if (!gallery) return <p className="muted center">Chargement…</p>;

  return (
    <section className="page">
      <h1>{gallery.title}</h1>
      {gallery.description && <p className="muted">{gallery.description}</p>}
      <PhotoGrid photos={gallery.photos} />
    </section>
  );
}
