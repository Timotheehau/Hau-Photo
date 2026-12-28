import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { GalleryVisibility } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import sharp, { type Metadata } from 'sharp';
import { GalleriesService } from '../galleries/galleries.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

// Petit VPS : un seul thread libvips et pas de cache, pour garder une empreinte mémoire basse.
sharp.concurrency(1);
sharp.cache(false);

const FORMATS: Record<string, { ext: string; mime: string }> = {
  jpeg: { ext: 'jpg', mime: 'image/jpeg' },
  png: { ext: 'png', mime: 'image/png' },
  webp: { ext: 'webp', mime: 'image/webp' },
  tiff: { ext: 'tif', mime: 'image/tiff' },
};

@Injectable()
export class PhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly galleries: GalleriesService,
  ) {}

  /**
   * Traitement synchrone à l'upload (pas de worker) :
   * - le format est vérifié sur le contenu réel du fichier, pas sur l'extension ;
   * - une version web (2560 px) et une miniature (640 px) sont générées en WebP,
   *   SANS métadonnées EXIF (donc sans coordonnées GPS) ;
   * - l'original est conservé tel quel pour le téléchargement client.
   */
  async upload(galleryId: string, file: Express.Multer.File) {
    const gallery = await this.prisma.gallery.findUnique({ where: { id: galleryId } });
    if (!gallery) throw new NotFoundException();
    if (gallery.visibility === GalleryVisibility.PUBLIC) await this.galleries.assertPortfolioCapacity(1);

    let meta: Metadata;
    try {
      meta = await sharp(file.buffer).metadata();
    } catch {
      throw new BadRequestException("Le fichier n'est pas une image valide");
    }
    const format = meta.format && FORMATS[meta.format];
    if (!format) throw new BadRequestException('Formats acceptés : JPEG, PNG, WebP, TIFF');

    const id = randomUUID();
    const base = `galleries/${gallery.id}/${id}`;
    let display: { data: Buffer; info: { width: number; height: number } };
    let thumb: Buffer;
    try {
      [display, thumb] = await Promise.all([
        sharp(file.buffer)
          .rotate()
          .resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer({ resolveWithObject: true }),
        sharp(file.buffer)
          .rotate()
          .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 75 })
          .toBuffer(),
      ]);
    } catch {
      // En-tête valide mais contenu illisible (fichier tronqué ou corrompu).
      throw new BadRequestException(`« ${file.originalname} » est endommagé ou incomplet : réexportez-le puis réessayez`);
    }

    const keys = {
      originalKey: `${base}/original.${format.ext}`,
      displayKey: `${base}/display.webp`,
      thumbKey: `${base}/thumb.webp`,
    };
    await Promise.all([
      this.storage.put(keys.originalKey, file.buffer, format.mime),
      this.storage.put(keys.displayKey, display.data, 'image/webp'),
      this.storage.put(keys.thumbKey, thumb, 'image/webp'),
    ]);

    const last = await this.prisma.photo.aggregate({ where: { galleryId }, _max: { sortOrder: true } });
    const photo = await this.prisma.photo.create({
      data: {
        id,
        galleryId,
        ...keys,
        filename: sanitizeFilename(file.originalname, format.ext),
        mimeType: format.mime,
        width: display.info.width,
        height: display.info.height,
        sizeBytes: file.size,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    const [withUrls] = await this.galleries.withUrls([photo]);
    return withUrls;
  }

  async reorder(galleryId: string, photoIds: string[]) {
    const count = await this.prisma.photo.count({ where: { galleryId, id: { in: photoIds } } });
    if (count !== photoIds.length) throw new BadRequestException('Photos inconnues dans cette galerie');
    await this.prisma.$transaction(
      photoIds.map((id, index) => this.prisma.photo.update({ where: { id }, data: { sortOrder: index } })),
    );
  }

  async remove(id: string) {
    const photo = await this.prisma.photo.delete({ where: { id } });
    await this.storage.deleteMany([photo.originalKey, photo.displayKey, photo.thumbKey]);
  }
}

function sanitizeFilename(name: string, ext: string) {
  const stem = name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w\-]+/g, '_').slice(0, 100);
  return `${stem || 'photo'}.${ext}`;
}
