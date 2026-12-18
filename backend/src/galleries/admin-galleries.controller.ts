import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateGalleryDto, UpdateGalleryDto } from './dto/gallery.dto';
import { GalleriesService } from './galleries.service';

/** Gestion des galeries : ADMIN et EDITOR. Suppression : ADMIN uniquement. */
@Roles(Role.ADMIN, Role.EDITOR)
@Controller('admin/galleries')
export class AdminGalleriesController {
  constructor(private readonly galleries: GalleriesService) {}

  @Get()
  list() {
    return this.galleries.adminList();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.galleries.adminGet(id);
  }

  @Post()
  create(@Body() dto: CreateGalleryDto) {
    return this.galleries.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGalleryDto) {
    return this.galleries.update(id, dto);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.galleries.remove(id);
  }
}
