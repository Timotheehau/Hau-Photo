import type { Request } from 'express';
import type { Conversation, Role } from '@prisma/client';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  typ: 'access';
}

export interface GalleryTokenPayload {
  gid: string;
  slug: string;
  typ: 'gallery' | 'archive';
}

/** Session d'un client connecté par lien e-mail : donne accès à toutes ses galeries. */
export interface ClientSessionPayload {
  sub: string; // e-mail du client
  typ: 'client';
}

export interface AuthUser {
  id: string;
  role: Role;
}

export interface AppRequest extends Request {
  user?: AuthUser;
  galleryAccess?: GalleryTokenPayload;
  conversation?: Conversation;
  clientEmail?: string;
}
