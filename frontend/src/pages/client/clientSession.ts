import { api } from '../../api';

export interface ClientGallerySummary {
  slug: string;
  title: string;
  photoCount: number;
  expiresAt: string | null;
  coverUrl: string | null;
}

export interface ClientMe {
  email: string;
  galleries: ClientGallerySummary[];
}

/** Déconnexion complète : session e-mail (cookie) et accès par mot de passe de cet onglet. */
export async function clientLogout() {
  await api('/client/logout', { method: 'POST' }).catch(() => undefined);
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith('hp_gallery_'))
    .forEach((k) => sessionStorage.removeItem(k));
}
