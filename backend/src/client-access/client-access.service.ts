import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { GalleryVisibility, Prisma } from '@prisma/client';
import { config } from '../config';
import { randomToken, sha256 } from '../common/crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

const fmtDate = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

@Injectable()
export class ClientAccessService {
  private readonly logger = new Logger(ClientAccessService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly storage: StorageService,
  ) {}

  /** Galeries privées, non expirées, rattachées à cet e-mail (casse ignorée). */
  private activeGalleriesWhere(email: string): Prisma.GalleryWhereInput {
    return {
      visibility: GalleryVisibility.PRIVATE,
      clientEmail: { equals: email, mode: 'insensitive' },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    };
  }

  private async createLoginToken(email: string, ttlMs: number) {
    const token = randomToken();
    await this.prisma.clientLoginToken.create({
      data: { email, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) },
    });
    // Jeton dans le fragment (#) : jamais envoyé au serveur web ni journalisé.
    return `${config().publicUrl}/client/connexion#${token}`;
  }

  /**
   * Le client demande un lien depuis /client. La réponse est toujours identique, que l'e-mail
   * ait des galeries ou non, et l'e-mail part en arrière-plan : impossible de deviner qui est client.
   */
  async requestLoginLink(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    void (async () => {
      const count = await this.prisma.gallery.count({ where: this.activeGalleriesWhere(email) });
      if (count === 0) return;
      const minutes = config().jwt.loginLinkTtlMinutes;
      const link = await this.createLoginToken(email, minutes * 60 * 1000);
      await this.mail.send(
        email,
        'Votre lien de connexion à vos photos',
        `Bonjour,\n\nVoici votre lien pour accéder à vos galeries photo :\n${link}\n\n` +
          `Il est valable ${minutes} minutes et ne fonctionne qu'une seule fois.\n` +
          `Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail.`,
      );
    })().catch((err: Error) => this.logger.error(`Lien de connexion : ${err.message}`));
  }

  /** E-mail "vos photos sont prêtes", envoyé par le photographe depuis l'admin. */
  async sendInvitation(galleryId: string) {
    const gallery = await this.prisma.gallery.findUnique({
      where: { id: galleryId },
      include: { _count: { select: { photos: true } } },
    });
    if (!gallery) throw new NotFoundException();
    if (gallery.visibility !== GalleryVisibility.PRIVATE || !gallery.clientEmail) {
      throw new BadRequestException("Seule une galerie client avec un e-mail peut recevoir l'accès");
    }
    if (gallery._count.photos === 0) throw new BadRequestException("Ajoutez d'abord des photos à la galerie");
    if (!this.mail.isConfigured) {
      throw new ServiceUnavailableException("Envoi d'e-mails non configuré (variables SMTP_* du .env)");
    }

    const days = config().jwt.invitationTtlDays;
    const email = gallery.clientEmail.toLowerCase();
    const link = await this.createLoginToken(email, days * 24 * 3600 * 1000);
    const hello = gallery.clientName ? `Bonjour ${gallery.clientName},` : 'Bonjour,';
    const sent = await this.mail.send(
      email,
      `Vos photos sont prêtes : ${gallery.title}`,
      `${hello}\n\nVos photos « ${gallery.title} » (${gallery._count.photos} photos) sont en ligne.\n\n` +
        `Accédez à votre galerie en un clic :\n${link}\n\n` +
        `Ce lien est personnel, valable ${days} jours et utilisable une seule fois. Ensuite, vous pourrez ` +
        `recevoir un nouveau lien à tout moment sur ${config().publicUrl}/client avec cette adresse e-mail.\n` +
        (gallery.expiresAt ? `\nLa galerie restera disponible jusqu'au ${fmtDate(gallery.expiresAt)}.\n` : '') +
        `\nÀ très bientôt !`,
    );
    if (!sent) throw new ServiceUnavailableException("L'e-mail n'a pas pu partir : vérifiez la configuration SMTP");
    const updated = await this.prisma.gallery.update({
      where: { id: galleryId },
      data: { accessSentAt: new Date() },
      select: { accessSentAt: true },
    });
    return { accessSentAt: updated.accessSentAt, sentTo: email };
  }

  /** Échange un lien e-mail contre une session. Usage unique, garanti même en cas de double clic. */
  async login(token: string) {
    const stored = await this.prisma.clientLoginToken.findUnique({ where: { tokenHash: sha256(token) } });
    const invalid = new UnauthorizedException('Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.');
    if (!stored || stored.usedAt || stored.expiresAt < new Date()) throw invalid;
    const consumed = await this.prisma.clientLoginToken.updateMany({
      where: { id: stored.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (consumed.count === 0) throw invalid;
    return stored.email;
  }

  async listGalleries(email: string) {
    const galleries = await this.prisma.gallery.findMany({
      where: this.activeGalleriesWhere(email),
      orderBy: { createdAt: 'desc' },
      include: {
        photos: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 1 },
        _count: { select: { photos: true } },
      },
    });
    return {
      email,
      galleries: await Promise.all(
        galleries.map(async (g) => ({
          slug: g.slug,
          title: g.title,
          photoCount: g._count.photos,
          expiresAt: g.expiresAt,
          coverUrl: g.photos[0] ? await this.storage.signedUrl(g.photos[0].thumbKey) : null,
        })),
      ),
    };
  }
}
