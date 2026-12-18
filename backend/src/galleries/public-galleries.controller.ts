import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { GalleryAccessGuard } from '../common/guards/gallery-access.guard';
import type { AppRequest } from '../common/types';
import { UnlockGalleryDto } from './dto/gallery.dto';
import { GalleriesService } from './galleries.service';

/** Portfolio public. Les galeries sensibles exigent l'en-tête X-Age-Confirmed: true. */
@Public()
@Controller('galleries')
export class PublicGalleriesController {
  constructor(private readonly galleries: GalleriesService) {}

  @Get()
  list() {
    return this.galleries.listPublic();
  }

  @Get(':slug')
  get(@Param('slug') slug: string, @Headers('x-age-confirmed') ageConfirmed?: string) {
    return this.galleries.getPublic(slug, ageConfirmed === 'true');
  }
}

/** Galeries privées des clients : mot de passe → jeton limité à la galerie. */
@Public()
@Controller('client-galleries')
export class ClientGalleriesController {
  constructor(private readonly galleries: GalleriesService) {}

  /** Anti force brute : 5 essais par minute et par IP. */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(':slug/unlock')
  @HttpCode(200)
  unlock(@Param('slug') slug: string, @Body() dto: UnlockGalleryDto) {
    return this.galleries.unlock(slug, dto.password);
  }

  @UseGuards(GalleryAccessGuard)
  @Get(':slug')
  get(@Req() req: AppRequest) {
    return this.galleries.getForClient(req.galleryAccess!);
  }

  @UseGuards(GalleryAccessGuard)
  @Get(':slug/photos/:photoId/download')
  download(@Req() req: AppRequest, @Param('photoId', ParseUUIDPipe) photoId: string) {
    return this.galleries.getDownloadUrl(req.galleryAccess!, photoId);
  }

  @UseGuards(GalleryAccessGuard)
  @Post(':slug/archive-link')
  @HttpCode(200)
  archiveLink(@Req() req: AppRequest) {
    return this.galleries.createArchiveLink(req.galleryAccess!);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Get(':slug/archive')
  archive(@Param('slug') slug: string, @Query('t') token: string, @Res() res: Response) {
    return this.galleries.streamArchive(slug, token ?? '', res);
  }
}
