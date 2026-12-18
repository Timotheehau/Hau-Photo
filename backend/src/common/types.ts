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

export interface AuthUser {
  id: string;
  role: Role;
}

export interface AppRequest extends Request {
  user?: AuthUser;
  galleryAccess?: GalleryTokenPayload;
  conversation?: Conversation;
}
