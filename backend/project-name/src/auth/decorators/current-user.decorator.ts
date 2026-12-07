import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../types/auth.types.js';

/**
 * Поточний користувач у методі контролера: `create(@CurrentUser() user: AuthenticatedUser)`.
 * Працює тільки разом з JwtAuthGuard — саме він кладе користувача в request.user.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user: AuthenticatedUser }>();
    return request.user;
  },
);
