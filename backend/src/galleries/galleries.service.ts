import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { GalleryVisibility, type Photo, Prisma } from '@prisma/client';
import archiver from 'archiver';
import type { Response } from 'express';
import { once } from 'node:events';
import { config } from '../config';
import { hashPassword, verifyPassword } from '../common/password';
import type { GalleryTokenPayload } from '../common/types';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreateGalleryDto, UpdateGalleryDto } from './dto/gallery.dto';

const PHOTO_ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }] satisfies Prisma.PhotoOrderByWithRelationInput[];

@Injectable()
export class GalleriesService {
  private readonly logger = new Logger(GalleriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  // ---------------------------------------------------------------- Public (portfolio)

  async listPublic() {
    const galleries = await this.prisma.gallery.findMany({
      where: { visibility: GalleryVisibility.PUBLIC },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: { photos: { orderBy: PHOTO_ORDER, take: 1 }, _count: { select: { photos: true } } },
    });
    return Promise.all(
      galleries.map(async (g) => ({
        slug: g.slug,
        title: g.title,
        description: g.description,
        isSensitive: g.isSensitive,
        photoCount: g._count.photos,
        // Pas d'aperçu pour les galeries sensibles : rien n'est envoyé avant confirmation.
        coverUrl: !g.isSensitive && g.photos[0] ? await this.storage.signedUrl(g.photos[0].thumbKey) : null,
      })),
    );
  }

  async getPublic(slug: string, ageConfirmed: boolean) {
    const gallery = await this.prisma.gallery.findFirst({
      where: { slug, visibility: GalleryVisibility.PUBLIC },
      include: { photos: { orderBy: PHOTO_ORDER } },
    });
    if (!gallery) throw new NotFoundException();
    if (gallery.isSensitive && !ageConfirmed) {
      throw new ForbiddenException({
        code: 'AGE_CONFIRMATION_REQUIRED',
        message: 'Cette galerie contient de la nudité artistique, réservée aux personnes majeures.',
      });
    }
    return {
      slug: gallery.slug,
      title: gallery.title,
      description: gallery.description,
      isSensitive: gallery.isSensitive,
      photos: await this.withUrls(gallery.photos),
    };
  }

  // ---------------------------------------------------------------- Clients (galeries privées)

  async unlock(slug: string, password: string) {
    const gallery = await this.prisma.gallery.findFirst({
      where: { slug, visibility: GalleryVisibility.PRIVATE },
    });
    const valid = await verifyPassword(gallery?.passwordHash, password);
    // Même message dans tous les cas : on ne révèle pas si la galerie existe.
    if (!gallery || !valid) throw new UnauthorizedException('Galerie ou mot de passe incorrect');
    if (gallery.expiresAt && gallery.expiresAt < new Date()) {
      throw new ForbiddenException('Cette galerie a expiré. Contactez le photographe.');
    }
    const { gallerySecret, galleryTtlSeconds } = config().jwt;
    const payload: GalleryTokenPayload = { gid: gallery.id, slug: gallery.slug, typ: 'gallery' };
    const token = await this.jwt.signAsync(payload, {
      secret: gallerySecret,
      expiresIn: galleryTtlSeconds,
      algorithm: 'HS256',
    });
    return { token, expiresIn: galleryTtlSeconds };
  }

  /**
   * Trace l'ouverture et prévient le photographe la PREMIÈRE fois seulement.
   * La mise à jour conditionnelle (firstOpenedAt null) garantit un seul e-mail,
   * même si le client ouvre la galerie sur deux appareils en même temps.
   */
  private async recordOpening(galleryId: string) {
    const now = new Date();
    const first = await this.prisma.gallery.updateMany({
      where: { id: galleryId, firstOpenedAt: null },
      data: { firstOpenedAt: now, lastOpenedAt: now },
    });
    if (first.count === 0) {
      await this.prisma.gallery.update({ where: { id: galleryId }, data: { lastOpenedAt: now } });
      return;
    }
    const gallery = await this.prisma.gallery.findUnique({
      where: { id: galleryId },
      include: { _count: { select: { photos: true } } },
    });
    if (!gallery) return;
    const who = gallery.clientName || 'Votre client';
    await this.mail.notifyAdmin(
      `${who} a ouvert sa galerie « ${gallery.title} »`,
      `${who} vient d'ouvrir pour la première fois sa galerie « ${gallery.title} » ` +
        `(${gallery._count.photos} photos), le ${now.toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}.\n\n` +
        `${config().publicUrl}/admin/galleries/${gallery.id}`,
    );
  }

  async getForClient(access: GalleryTokenPayload) {
    const gallery = await this.findActivePrivate(access.gid);
    await this.recordOpening(gallery.id);
    return {
      slug: gallery.slug,
      title: gallery.title,
      description: gallery.description,
      clientName: gallery.clientName,
      expiresAt: gallery.expiresAt,
      photos: await this.withUrls(gallery.photos),
    };
  }

  async getDownloadUrl(access: GalleryTokenPayload, photoId: string) {
    const photo = await this.prisma.photo.findFirst({ where: { id: photoId, galleryId: access.gid } });
    if (!photo) throw new NotFoundException();
    return { url: await this.storage.signedUrl(photo.originalKey, { downloadName: photo.filename }) };
  }

  /** Jeton à usage court (5 min) pour un lien de téléchargement ZIP utilisable directement par le navigateur. */
  async createArchiveLink(access: GalleryTokenPayload) {
    const payload: GalleryTokenPayload = { gid: access.gid, slug: access.slug, typ: 'archive' };
    const token = await this.jwt.signAsync(payload, {
      secret: config().jwt.gallerySecret,
      expiresIn: 300,
      algorithm: 'HS256',
    });
    return { url: `/api/client-galleries/${access.slug}/archive?t=${encodeURIComponent(token)}` };
  }

  /** Archive ZIP envoyée en streaming : S3 → API → navigateur, sans fichier temporaire ni worker. */
  async streamArchive(slug: string, token: string, res: Response) {
    let payload: GalleryTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<GalleryTokenPayload>(token, {
        secret: config().jwt.gallerySecret,
        algorithms: ['HS256'],
      });
      if (payload.typ !== 'archive' || payload.slug !== slug) throw new Error();
    } catch {
      throw new UnauthorizedException('Lien de téléchargement expiré');
    }
    const gallery = await this.findActivePrivate(payload.gid);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${gallery.slug}.zip"`);
    // Les JPEG sont déjà compressés : "store" évite de consommer du CPU pour rien.
    const archive = archiver('zip', { store: true });
    archive.on('warning', (err) => this.logger.warn(err.message));
    archive.pipe(res);

    try {
      for (const [i, photo] of gallery.photos.entries()) {
        const body = await this.storage.getStream(photo.originalKey);
        archive.append(body, { name: `${String(i + 1).padStart(3, '0')}-${photo.filename}` });
        await once(archive, 'entry'); // une photo à la fois : mémoire constante
      }
      await archive.finalize();
    } catch (err) {
      this.logger.error(`Archive ${gallery.slug} interrompue : ${(err as Error).message}`);
      archive.abort();
      res.destroy();
    }
  }

  private async findActivePrivate(id: string) {
    const gallery = await this.prisma.gallery.findFirst({
      where: { id, visibility: GalleryVisibility.PRIVATE },
      include: { photos: { orderBy: PHOTO_ORDER } },
    });
    if (!gallery) throw new NotFoundException();
    if (gallery.expiresAt && gallery.expiresAt < new Date()) throw new ForbiddenException('Galerie expirée');
    return gallery;
  }

  // ---------------------------------------------------------------- Administration

  async adminList() {
    const galleries = await this.prisma.gallery.findMany({
      orderBy: [{ visibility: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: { _count: { select: { photos: true } } },
    });
    return {
      portfolioPhotoCount: await this.countPortfolioPhotos(),
      maxPortfolioPhotos: config().limits.maxPortfolioPhotos,
      galleries: galleries.map(({ passwordHash, _count, ...g }) => ({
        ...g,
        hasPassword: Boolean(passwordHash),
        photoCount: _count.photos,
      })),
    };
  }

  async adminGet(id: string) {
    const gallery = await this.prisma.gallery.findUnique({
      where: { id },
      include: { photos: { orderBy: PHOTO_ORDER } },
    });
    if (!gallery) throw new NotFoundException();
    const { passwordHash, photos, ...rest } = gallery;
    return { ...rest, hasPassword: Boolean(passwordHash), photos: await this.withUrls(photos) };
  }

  async create(dto: CreateGalleryDto) {
    if (dto.visibility === GalleryVisibility.PRIVATE && !dto.clientEmail) {
      throw new BadRequestException("Une galerie client doit avoir l'e-mail du client");
    }
    const { password, expiresAt, removePassword: _ignored, ...data } = dto;
    const gallery = await this.prisma.gallery.create({
      data: {
        ...data,
        clientEmail: data.clientEmail?.trim().toLowerCase(),
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        passwordHash: password ? await hashPassword(password) : null,
      },
    });
    return this.adminGet(gallery.id);
  }

  async update(id: string, dto: UpdateGalleryDto) {
    const current = await this.prisma.gallery.findUnique({
      where: { id },
      include: { _count: { select: { photos: true } } },
    });
    if (!current) throw new NotFoundException();

    const visibility = dto.visibility ?? current.visibility;
    if (visibility === GalleryVisibility.PRIVATE && !(dto.clientEmail ?? current.clientEmail)) {
      throw new BadRequestException("Une galerie client doit avoir l'e-mail du client");
    }
    if (current.visibility === GalleryVisibility.PRIVATE && visibility === GalleryVisibility.PUBLIC) {
      await this.assertPortfolioCapacity(current._count.photos);
    }

    const { password, expiresAt, removePassword, ...data } = dto;
    await this.prisma.gallery.update({
      where: { id },
      data: {
        ...data,
        ...(data.clientEmail && { clientEmail: data.clientEmail.trim().toLowerCase() }),
        ...(removePassword && { passwordHash: null }),
        ...(expiresAt !== undefined && { expiresAt: expiresAt ? new Date(expiresAt) : null }),
        ...(password && { passwordHash: await hashPassword(password) }),
        // Une galerie publique ne garde ni mot de passe ni données client.
        ...(visibility === GalleryVisibility.PUBLIC && {
          passwordHash: null,
          clientName: null,
          clientEmail: null,
          expiresAt: null,
        }),
      },
    });
    return this.adminGet(id);
  }

  async remove(id: string) {
    const photos = await this.prisma.photo.findMany({ where: { galleryId: id } });
    await this.prisma.gallery.delete({ where: { id } });
    await this.storage.deleteMany(photos.flatMap((p) => [p.originalKey, p.displayKey, p.thumbKey]));
  }

  countPortfolioPhotos() {
    return this.prisma.photo.count({ where: { gallery: { visibility: GalleryVisibility.PUBLIC } } });
  }

  /** Le portfolio est limité à MAX_PORTFOLIO_PHOTOS (50 par défaut) photos HD. */
  async assertPortfolioCapacity(adding: number) {
    const max = config().limits.maxPortfolioPhotos;
    const count = await this.countPortfolioPhotos();
    if (count + adding > max) {
      throw new BadRequestException(`Limite du portfolio atteinte (${count}/${max} photos)`);
    }
  }

  async withUrls(photos: Photo[]) {
    return Promise.all(
      photos.map(async (p) => ({
        id: p.id,
        filename: p.filename,
        width: p.width,
        height: p.height,
        sortOrder: p.sortOrder,
        thumbUrl: await this.storage.signedUrl(p.thumbKey),
        displayUrl: await this.storage.signedUrl(p.displayKey),
      })),
    );
  }
}
