import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { GalleryVisibility } from '@prisma/client';
import { config } from '../../config';
import { PrismaService } from '../../prisma/prisma.service';
import { readClientSession } from '../client-session';
import type { AppRequest, GalleryTokenPayload } from '../types';

/**
 * Accès client à une galerie privée, par l'un de ces deux moyens :
 * 1. session client (cookie, après lien e-mail) : la galerie doit appartenir à cet e-mail.
 *    Vérifié à chaque requête : si le photographe change l'e-mail de la galerie, l'accès est coupé ;
 * 2. jeton de galerie (en-tête X-Gallery-Token), obtenu avec le mot de passe facultatif.
 */
@Injectable()
export class GalleryAccessGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const slug = req.params.slug;

    const header = req.header('x-gallery-token');
    if (header) {
      try {
        const payload = await this.jwt.verifyAsync<GalleryTokenPayload>(header, {
          secret: config().jwt.gallerySecret,
          algorithms: ['HS256'],
        });
        if (payload.typ === 'gallery' && payload.slug === slug) {
          req.galleryAccess = payload;
          return true;
        }
      } catch {
        // jeton expiré ou invalide : on tente la session client
      }
    }

    const email = await readClientSession(this.jwt, req);
    if (email && typeof slug === 'string') {
      const gallery = await this.prisma.gallery.findFirst({
        where: {
          slug,
          visibility: GalleryVisibility.PRIVATE,
          clientEmail: { equals: email, mode: 'insensitive' },
        },
        select: { id: true, slug: true },
      });
      if (gallery) {
        req.clientEmail = email;
        req.galleryAccess = { gid: gallery.id, slug: gallery.slug, typ: 'gallery' };
        return true;
      }
    }
    throw new UnauthorizedException('Accès à la galerie expiré ou invalide');
  }
}
