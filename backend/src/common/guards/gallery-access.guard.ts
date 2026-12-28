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

  /**
   * Chaque moyen d'accès est TOUJOURS vérifié cryptographiquement, sans branche conditionnée par la
   * présence d'un en-tête ou d'un cookie : l'absence d'une preuve ne peut jamais ouvrir un raccourci.
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const slug = String(req.params.slug ?? '');

    const access = (await this.fromGalleryToken(req, slug)) ?? (await this.fromClientSession(req, slug));
    if (access === null) throw new UnauthorizedException('Accès à la galerie expiré ou invalide');

    req.galleryAccess = access.payload;
    req.clientEmail = access.clientEmail;
    return true;
  }

  /** Jeton obtenu avec le mot de passe de galerie (en-tête X-Gallery-Token), lié à CETTE galerie. */
  private async fromGalleryToken(req: AppRequest, slug: string): Promise<GrantedAccess | null> {
    try {
      const payload = await this.jwt.verifyAsync<GalleryTokenPayload>(req.header('x-gallery-token') ?? '', {
        secret: config().jwt.gallerySecret,
        algorithms: ['HS256'],
      });
      return payload.typ === 'gallery' && payload.slug === slug ? { payload } : null;
    } catch {
      return null; // absent, expiré, falsifié ou signé pour une autre galerie
    }
  }

  /** Session client (cookie signé) : la galerie doit appartenir à l'e-mail de la session, vérifié en base. */
  private async fromClientSession(req: AppRequest, slug: string): Promise<GrantedAccess | null> {
    const email = await readClientSession(this.jwt, req);
    if (email === null) return null;
    const gallery = await this.prisma.gallery.findFirst({
      where: { slug, visibility: GalleryVisibility.PRIVATE, clientEmail: { equals: email, mode: 'insensitive' } },
      select: { id: true, slug: true },
    });
    return gallery === null
      ? null
      : { payload: { gid: gallery.id, slug: gallery.slug, typ: 'gallery' }, clientEmail: email };
  }
}

interface GrantedAccess {
  payload: GalleryTokenPayload;
  clientEmail?: string;
}
