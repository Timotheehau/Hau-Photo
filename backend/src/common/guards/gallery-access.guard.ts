import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { config } from '../../config';
import type { AppRequest, GalleryTokenPayload } from '../types';

/**
 * Accès client à une galerie privée : jeton obtenu après saisie du mot de passe,
 * limité à UNE galerie (slug) et à une durée courte. Envoyé dans X-Gallery-Token.
 */
@Injectable()
export class GalleryAccessGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const token = req.header('x-gallery-token');
    if (!token) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync<GalleryTokenPayload>(token, {
        secret: config().jwt.gallerySecret,
        algorithms: ['HS256'],
      });
      if (payload.typ !== 'gallery' || payload.slug !== req.params.slug) throw new Error();
      req.galleryAccess = payload;
      return true;
    } catch {
      throw new UnauthorizedException('Accès à la galerie expiré ou invalide');
    }
  }
}
