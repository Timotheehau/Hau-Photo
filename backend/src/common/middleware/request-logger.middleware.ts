import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

/**
 * Journalisation des requêtes compatible RGPD : pas d'adresse IP, pas de
 * query string (qui peut contenir des jetons), pas de corps de requête.
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const start = process.hrtime.bigint();
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      const path = req.originalUrl.split('?')[0];
      this.logger.log(`${req.method} ${path} ${res.statusCode} ${ms.toFixed(1)}ms ${requestId}`);
    });
    next();
  }
}
