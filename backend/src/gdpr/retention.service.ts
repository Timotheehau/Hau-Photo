import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

/**
 * Durées de conservation (RGPD art. 5-1-e), appliquées par une tâche planifiée
 * dans le process de l'API (pas de worker séparé) :
 * - conversations sans activité depuis N mois → supprimées ;
 * - galeries client expirées depuis N jours → photos S3 + données supprimées ;
 * - refresh tokens expirés ou révoqués → supprimés.
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purge() {
    const { conversationRetentionMonths, galleryPurgeDaysAfterExpiry } = config().gdpr;
    const now = new Date();

    const conversationLimit = new Date(now);
    conversationLimit.setMonth(conversationLimit.getMonth() - conversationRetentionMonths);
    const conversations = await this.prisma.conversation.deleteMany({
      where: { lastActivityAt: { lt: conversationLimit } },
    });

    const galleryLimit = new Date(now.getTime() - galleryPurgeDaysAfterExpiry * 24 * 3600 * 1000);
    const expired = await this.prisma.gallery.findMany({
      where: { expiresAt: { lt: galleryLimit } },
      include: { photos: true },
    });
    for (const gallery of expired) {
      await this.storage.deleteMany(gallery.photos.flatMap((p) => [p.originalKey, p.displayKey, p.thumbKey]));
      await this.prisma.gallery.delete({ where: { id: gallery.id } });
    }

    const tokens = await this.prisma.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }] },
    });

    const links = await this.prisma.clientLoginToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }] },
    });

    this.logger.log(
      `Purge RGPD : ${conversations.count} conversation(s), ${expired.length} galerie(s), ` +
        `${tokens.count} jeton(s) de session, ${links.count} lien(s) client`,
    );
  }
}
