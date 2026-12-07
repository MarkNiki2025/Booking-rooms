import type { CookieOptions, Request, Response } from 'express';

export const REFRESH_COOKIE = 'refreshToken';

/**
 * httpOnly — JavaScript на сторінці не може прочитати cookie (захист від XSS).
 * path '/auth' — браузер надсилає її тільки на /auth/..., а не з кожним запитом.
 * sameSite 'lax' працює, поки фронт і бекенд на одному сайті (localhost:5173 і localhost:3000).
 * Якщо в продакшені вони будуть на різних доменах, знадобиться sameSite: 'none' + secure: true.
 */
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/auth',
};

export function setRefreshCookie(
  response: Response,
  token: string,
  expiresAt: Date,
): void {
  response.cookie(REFRESH_COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export function clearRefreshCookie(response: Response): void {
  response.clearCookie(REFRESH_COOKIE, cookieOptions);
}

/** Прочитати refresh-токен із заголовка Cookie (без окремої бібліотеки cookie-parser). */
export function readRefreshCookie(request: Request): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== REFRESH_COOKIE) continue;

    try {
      return decodeURIComponent(part.slice(separator + 1).trim()) || undefined;
    } catch {
      return undefined;
    }
  }

  return undefined;
}
