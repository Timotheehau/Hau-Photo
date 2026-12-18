import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { config } from '../config';
import { randomToken, sha256 } from '../common/crypto';
import { verifyPassword } from '../common/password';
import type { AccessTokenPayload } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const valid = await verifyPassword(user?.passwordHash, password);
    if (!user || !valid) throw new UnauthorizedException('Identifiants invalides');
    return this.issueTokens(user);
  }

  /** Rotation : chaque refresh token n'est utilisable qu'une fois. */
  async refresh(rawToken: string | undefined) {
    if (!rawToken) throw new UnauthorizedException();
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { user: true },
    });
    if (!stored) throw new UnauthorizedException();

    if (stored.revokedAt) {
      // Réutilisation d'un jeton déjà consommé = vol probable : on coupe toutes les sessions.
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException();
    }
    if (stored.expiresAt < new Date()) throw new UnauthorizedException();

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(stored.user);
  }

  async logout(rawToken: string | undefined) {
    if (!rawToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokens(user: User) {
    const { accessTtlSeconds, refreshTtlDays, accessSecret } = config().jwt;
    const payload: AccessTokenPayload = { sub: user.id, role: user.role, typ: 'access' };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessTtlSeconds,
      algorithm: 'HS256',
    });

    const refreshToken = randomToken(48);
    const refreshExpiresAt = new Date(Date.now() + refreshTtlDays * 24 * 3600 * 1000);
    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt },
    });

    return {
      accessToken,
      expiresIn: accessTtlSeconds,
      refreshToken,
      refreshExpiresAt,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }
}
