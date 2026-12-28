import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ConversationTokenGuard } from '../common/guards/conversation-token.guard';
import type { AppRequest } from '../common/types';
import { CreateConversationDto, PostMessageDto, UpdateConversationDto } from './dto/messages.dto';
import { MessagesService } from './messages.service';

/** Messagerie privée côté prospect : sans compte, via un jeton secret personnel. */
@Public()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly messages: MessagesService) {}

  @Throttle({ default: { limit: 3, ttl: 10 * 60_000 } })
  @Post()
  create(@Body() dto: CreateConversationDto) {
    return this.messages.create(dto);
  }

  @UseGuards(ConversationTokenGuard)
  @Get('me')
  get(@Req() req: AppRequest) {
    return this.messages.getForProspect(req.conversation!);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(ConversationTokenGuard)
  @Post('me/messages')
  reply(@Req() req: AppRequest, @Body() dto: PostMessageDto) {
    return this.messages.replyAsProspect(req.conversation!, dto.body);
  }

  @UseGuards(ConversationTokenGuard)
  @Get('me/export')
  export(@Req() req: AppRequest) {
    return this.messages.exportForProspect(req.conversation!);
  }

  @UseGuards(ConversationTokenGuard)
  @Delete('me')
  @HttpCode(204)
  async erase(@Req() req: AppRequest) {
    await this.messages.eraseForProspect(req.conversation!);
  }
}

/** Boîte de réception du photographe : ADMIN uniquement. */
@Roles(Role.ADMIN)
@Controller('admin/conversations')
export class AdminConversationsController {
  constructor(private readonly messages: MessagesService) {}

  @Get()
  list() {
    return this.messages.adminList();
  }

  // Déclarée avant ':id' pour ne pas être capturée par la route paramétrée.
  @Get('unread-count')
  unreadCount() {
    return this.messages.unreadCount();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.messages.adminGet(id);
  }

  @Post(':id/messages')
  reply(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PostMessageDto) {
    return this.messages.replyAsStaff(id, dto.body);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateConversationDto) {
    return this.messages.setStatus(id, dto.status);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.messages.remove(id);
  }
}
