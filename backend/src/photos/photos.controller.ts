import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { memoryStorage } from 'multer';
import { config } from '../config';
import { Roles } from '../common/decorators/roles.decorator';
import { ReorderPhotosDto } from '../galleries/dto/gallery.dto';
import { PhotosService } from './photos.service';

@Roles(Role.ADMIN, Role.EDITOR)
@Controller('admin')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  /** Une photo par requête : la mémoire reste bornée même avec des fichiers HD. */
  @Post('galleries/:id/photos')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: config().limits.maxUploadBytes, files: 1, fields: 0 },
    }),
  )
  upload(@Param('id', ParseUUIDPipe) galleryId: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Fichier manquant (champ "file")');
    return this.photos.upload(galleryId, file);
  }

  @Put('galleries/:id/photos/order')
  @HttpCode(204)
  async reorder(@Param('id', ParseUUIDPipe) galleryId: string, @Body() dto: ReorderPhotosDto) {
    await this.photos.reorder(galleryId, dto.photoIds);
  }

  @Roles(Role.ADMIN)
  @Delete('photos/:photoId')
  @HttpCode(204)
  async remove(@Param('photoId', ParseUUIDPipe) id: string) {
    await this.photos.remove(id);
  }
}
