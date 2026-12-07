import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

vi.mock('argon2', () => ({
  argon2id: 2,
  hash: vi.fn(),
  verify: vi.fn(),
}));

describe('AuthService', () => {
  const user = {
    id: 12,
    name: 'Alex Smith',
    email: 'alex@example.com',
    passwordHash: 'stored-hash',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const findUnique = vi.fn();
  const create = vi.fn();
  const signAsync = vi.fn().mockResolvedValue('signed-jwt');
  const prisma = { users: { findUnique, create } } as unknown as PrismaService;
  const jwt = { signAsync } as unknown as JwtService;
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(prisma, jwt);
  });

  it('registers with a password hash and returns a token without the hash', async () => {
    vi.mocked(argon2.hash).mockResolvedValue('new-hash');
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue(user);

    const result = await service.register({
      name: ' Alex Smith ',
      email: ' ALEX@example.com ',
      password: 'strong-password',
    });

    expect(argon2.hash).toHaveBeenCalledWith('strong-password', {
      type: argon2.argon2id,
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        name: 'Alex Smith',
        email: 'alex@example.com',
        passwordHash: 'new-hash',
      },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    expect(result).toEqual({
      accessToken: 'signed-jwt',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
    expect(signAsync).toHaveBeenCalledWith({ sub: user.id, email: user.email });
  });

  it('rejects registration when the email is already registered', async () => {
    findUnique.mockResolvedValue(user);

    await expect(
      service.register({
        name: 'Alex Smith',
        email: user.email,
        password: 'strong-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(create).not.toHaveBeenCalled();
  });

  it('rejects login when the password does not match', async () => {
    findUnique.mockResolvedValue(user);
    vi.mocked(argon2.verify).mockResolvedValue(false);

    await expect(
      service.login({ email: user.email, password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(signAsync).not.toHaveBeenCalled();
  });

  it('logs in with a valid password and never returns the password hash', async () => {
    findUnique.mockResolvedValue(user);
    vi.mocked(argon2.verify).mockResolvedValue(true);

    const result = await service.login({
      email: user.email,
      password: 'strong-password',
    });

    expect(result.accessToken).toBe('signed-jwt');
    expect(result.user).not.toHaveProperty('passwordHash');
  });
});
