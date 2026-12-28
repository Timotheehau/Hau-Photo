import type { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { config } from '../config';
import type { ClientSessionPayload } from './types';

/**
 * Cookie de session client : httpOnly (illisible par le JavaScript, donc à l'abri d'un vol par XSS),
 * SameSite=Strict (jamais envoyé depuis un autre site) et limité aux routes /api.
 */
export const CLIENT_COOKIE = 'hp_client';

export async function setClientSession(jwt: JwtService, res: Response, email: string) {
  const days = config().jwt.clientSessionDays;
  const payload: ClientSessionPayload = { sub: email, typ: 'client' };
  const token = await jwt.signAsync(payload, {
    secret: config().jwt.gallerySecret,
    expiresIn: days * 24 * 3600,
    algorithm: 'HS256',
  });
  res.cookie(CLIENT_COOKIE, token, {
    httpOnly: true,
    secure: config().isProd,
    sameSite: 'strict',
    path: '/api',
    maxAge: days * 24 * 3600 * 1000,
  });
}

export function clearClientSession(res: Response) {
  res.clearCookie(CLIENT_COOKIE, { path: '/api' });
}

/** E-mail du client connecté, ou null si pas de session valide. */
export async function readClientSession(jwt: JwtService, req: Request): Promise<string | null> {
  const cookie: unknown = req.cookies?.[CLIENT_COOKIE];
  try {
    // Toujours vérifié : un cookie absent ou mal formé échoue à la vérification de signature.
    const payload = await jwt.verifyAsync<ClientSessionPayload>(typeof cookie === 'string' ? cookie : '', {
      secret: config().jwt.gallerySecret,
      algorithms: ['HS256'],
    });
    return payload.typ === 'client' ? payload.sub : null;
  } catch {
    return null;
  }
}
