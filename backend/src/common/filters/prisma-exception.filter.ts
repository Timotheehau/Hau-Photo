import { ArgumentsHost, Catch, ConflictException, ExceptionFilter, NotFoundException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';

/** Traduit les erreurs Prisma connues en réponses HTTP propres (sans fuite de détails SQL). */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    switch (exception.code) {
      case 'P2002':
        return super.catch(new ConflictException('Cette valeur existe déjà'), host);
      case 'P2025':
        return super.catch(new NotFoundException(), host);
      default:
        return super.catch(exception, host);
    }
  }
}
