import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

/** Скільки живе refresh-токен: 30 днів. Кожна ротація видає новий токен на повний термін. */
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface IssuedRefreshToken {
  token: string;
  expiresAt: Date;
}

/**
 * Токен — 32 випадкові байти, тому повільний хеш (argon2) тут не потрібен:
 * підібрати його неможливо. SHA-256 достатньо, щоб у базі не лежали живі токени.
 */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class RefreshTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** Створити новий refresh-токен. Без familyId починається нова сесія. */
  async issue(
    userId: number,
    familyId: string = randomUUID(),
  ): Promise<IssuedRefreshToken> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    await this.prisma.refreshTokens.create({
      data: { userId, familyId, tokenHash: hashToken(token), expiresAt },
    });

    return { token, expiresAt };
  }

  /**
   * Ротація: перевірити токен, «спалити» його і видати наступний у тій самій сесії.
   * Повторне використання вже спаленого токена = ознака крадіжки → відкликаємо всю сесію.
   */
  async rotate(
    token: string,
  ): Promise<{ userId: number; next: IssuedRefreshToken }> {
    const stored = await this.prisma.refreshTokens.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    if (stored.revokedAt) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token has already been used.');
    }

    if (stored.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token has expired.');
    }

    // Умова revokedAt: null робить «спалювання» атомарним: якщо два запити
    // прийшли одночасно з тим самим токеном, оновити рядок зможе лише один.
    const { count } = await this.prisma.refreshTokens.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (count === 0) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token has already been used.');
    }

    const next = await this.issue(stored.userId, stored.familyId);
    return { userId: stored.userId, next };
  }

  /** Вихід: відкликати всю сесію, до якої належить токен. Невідомий токен просто ігнорується. */
  async revoke(token: string): Promise<void> {
    const stored = await this.prisma.refreshTokens.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { familyId: true },
    });

    if (stored) {
      await this.revokeFamily(stored.familyId);
    }
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshTokens.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
