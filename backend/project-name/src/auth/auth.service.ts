import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import {
  RefreshTokenService,
  type IssuedRefreshToken,
} from './refresh-token.service.js';
import type { AuthSession, AuthenticatedUser } from './types/auth.types.js';

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly refreshTokens: RefreshTokenService,
  ) {}

  async register(input: RegisterDto): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();

    const existingUser = await this.prisma.users.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });

    try {
      const user = await this.prisma.users.create({
        data: { name, email, passwordHash },
        select: publicUserSelect,
      });

      return this.startSession(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('An account with this email already exists.');
      }

      throw error;
    }
  }

  async login(input: LoginDto): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    const user = await this.prisma.users.findUnique({ where: { email } });

    if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    return this.startSession(user);
  }

  /** Обміняти refresh-токен на нову пару токенів (старий refresh стає недійсним). */
  async refresh(refreshToken: string): Promise<AuthSession> {
    const { userId, next } = await this.refreshTokens.rotate(refreshToken);

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: publicUserSelect,
    });

    if (!user) {
      throw new UnauthorizedException('User no longer exists.');
    }

    return this.buildSession(user, next);
  }

  /** Вихід: відкликати сесію. Без токена робити нічого не треба. */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) {
      await this.refreshTokens.revoke(refreshToken);
    }
  }

  private async startSession(user: AuthenticatedUser): Promise<AuthSession> {
    const refreshToken = await this.refreshTokens.issue(user.id);
    return this.buildSession(user, refreshToken);
  }

  private async buildSession(
    user: AuthenticatedUser,
    refreshToken: IssuedRefreshToken,
  ): Promise<AuthSession> {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    return {
      accessToken,
      refreshToken: refreshToken.token,
      refreshTokenExpiresAt: refreshToken.expiresAt,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    };
  }
}
