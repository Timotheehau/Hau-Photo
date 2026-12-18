import { Module } from '@nestjs/common';
import { AdminGalleriesController } from './admin-galleries.controller';
import { GalleriesService } from './galleries.service';
import { ClientGalleriesController, PublicGalleriesController } from './public-galleries.controller';

@Module({
  controllers: [PublicGalleriesController, ClientGalleriesController, AdminGalleriesController],
  providers: [GalleriesService],
  exports: [GalleriesService],
})
export class GalleriesModule {}
