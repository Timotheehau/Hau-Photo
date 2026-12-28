import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { readClientSession } from '../client-session';
import type { AppRequest } from '../types';

/** Exige une session client (cookie posé après clic sur un lien e-mail). */
@Injectable()
export class ClientSessionGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const email = await readClientSession(this.jwt, req);
    if (!email) throw new UnauthorizedException();
    req.clientEmail = email;
    return true;
  }
}
