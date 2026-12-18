import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AppRequest } from '../types';

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AppRequest>().user;
});
