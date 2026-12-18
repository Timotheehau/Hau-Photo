import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { sha256 } from '../crypto';
import type { AppRequest } from '../types';

/**
 * Accès d'un prospect à SA conversation, via le jeton secret remis à la création
 * (en-tête X-Conversation-Token). Le jeton est comparé à son hash en base.
 */
@Injectable()
export class ConversationTokenGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const token = req.header('x-conversation-token');
    if (!token || token.length > 128) throw new UnauthorizedException();
    const conversation = await this.prisma.conversation.findUnique({
      where: { accessTokenHash: sha256(token) },
    });
    if (!conversation) throw new UnauthorizedException();
    req.conversation = conversation;
    return true;
  }
}
