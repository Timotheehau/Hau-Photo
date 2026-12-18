import { Module } from '@nestjs/common';
import { GalleriesModule } from '../galleries/galleries.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';

@Module({
  imports: [GalleriesModule],
  controllers: [PhotosController],
  providers: [PhotosService],
})
export class PhotosModule {}
