import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../../config';

/**
 * Protection CSRF des requêtes qui modifient l'état : si le navigateur envoie
 * un en-tête Origin, il doit correspondre au domaine du site.
 */
@Injectable()
export class OriginCheckMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.header('origin');
    if (origin && origin !== config().publicUrl) throw new ForbiddenException('Origine refusée');
    next();
  }
}
