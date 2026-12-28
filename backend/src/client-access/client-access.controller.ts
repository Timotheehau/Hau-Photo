import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { clearClientSession, setClientSession } from '../common/client-session';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ClientSessionGuard } from '../common/guards/client-session.guard';
import type { AppRequest } from '../common/types';
import { ClientLoginDto, RequestLoginLinkDto } from './client-access.dto';
import { ClientAccessService } from './client-access.service';

/** Espace client : connexion par lien e-mail, sans mot de passe. */
@Public()
@Controller('client')
export class ClientAccessController {
  constructor(
    private readonly clientAccess: ClientAccessService,
    private readonly jwt: JwtService,
  ) {}

  @Throttle({ default: { limit: 3, ttl: 10 * 60_000 } })
  @Post('login-link')
  @HttpCode(202)
  requestLink(@Body() dto: RequestLoginLinkDto) {
    void this.clientAccess.requestLoginLink(dto.email);
    return { message: 'Si des galeries sont associées à cette adresse, un lien de connexion vient de vous être envoyé.' };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: ClientLoginDto, @Res({ passthrough: true }) res: Response) {
    const email = await this.clientAccess.login(dto.token);
    await setClientSession(this.jwt, res, email);
    return this.clientAccess.listGalleries(email);
  }

  @UseGuards(ClientSessionGuard)
  @Get('me')
  me(@Req() req: AppRequest) {
    return this.clientAccess.listGalleries(req.clientEmail!);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    clearClientSession(res);
  }
}

/** Envoi de l'accès au client depuis l'admin. */
@Roles(Role.ADMIN, Role.EDITOR)
@Controller('admin/galleries')
export class AdminClientAccessController {
  constructor(private readonly clientAccess: ClientAccessService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/send-access')
  @HttpCode(200)
  send(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientAccess.sendInvitation(id);
  }
}
