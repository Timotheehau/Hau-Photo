import type { AdminGallery } from './types';

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Indique si le client a consulté sa galerie privée. */
export default function OpenedStatus({ gallery, detailed }: { gallery: AdminGallery; detailed?: boolean }) {
  if (!gallery.firstOpenedAt) return <span className="status status-pending">● Jamais ouverte</span>;
  return (
    <span className="status status-ok" title={`Première ouverture : ${fmt(gallery.firstOpenedAt)}`}>
      ● Ouverte{detailed ? ` le ${fmt(gallery.firstOpenedAt)}` : ''}
      {gallery.lastOpenedAt && gallery.lastOpenedAt !== gallery.firstOpenedAt && ` · dernière visite ${fmt(gallery.lastOpenedAt)}`}
    </span>
  );
}
