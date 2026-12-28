import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { ClientAccessModule } from './client-access/client-access.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { OriginCheckMiddleware } from './common/middleware/origin-check.middleware';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';
import { NoStoreMiddleware } from './common/middleware/security-headers.middleware';
import { GalleriesModule } from './galleries/galleries.module';
import { GdprModule } from './gdpr/gdpr.module';
import { HealthController } from './health.controller';
import { SiteInfoController } from './site-info.controller';
import { MailModule } from './mail/mail.module';
import { MessagesModule } from './messages/messages.module';
import { PhotosModule } from './photos/photos.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // Limite globale : 120 requêtes / minute / IP (les routes sensibles ont leurs propres limites).
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    JwtModule.register({ global: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    StorageModule,
    MailModule,
    AuthModule,
    UsersModule,
    GalleriesModule,
    PhotosModule,
    MessagesModule,
    GdprModule,
    ClientAccessModule,
  ],
  controllers: [HealthController, SiteInfoController],
  providers: [
    // Ordre d'exécution : limitation de débit → authentification → rôles.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestLoggerMiddleware, NoStoreMiddleware, OriginCheckMiddleware)
      .forRoutes('{*splat}');
  }
}
