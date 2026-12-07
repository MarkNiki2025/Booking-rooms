import { UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { RefreshTokenService } from './refresh-token.service.js';

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

describe('RefreshTokenService', () => {
  const create = vi.fn();
  const findUnique = vi.fn();
  const updateMany = vi.fn();
  const prisma = {
    refreshTokens: { create, findUnique, updateMany },
  } as unknown as PrismaService;
  let service: RefreshTokenService;

  const activeToken = {
    id: 'token-1',
    userId: 7,
    familyId: 'family-1',
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null as Date | null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
    service = new RefreshTokenService(prisma);
  });

  it('stores only a hash of the issued token', async () => {
    const { token, expiresAt } = await service.issue(7);

    const data = create.mock.calls[0][0].data;
    expect(data.userId).toBe(7);
    expect(data.tokenHash).toBe(sha256(token));
    expect(data.tokenHash).not.toBe(token);
    expect(data.expiresAt).toEqual(expiresAt);
    expect(data.familyId).toEqual(expect.any(String));
  });

  it('rotates a valid token: burns it and issues the next one in the same family', async () => {
    findUnique.mockResolvedValue(activeToken);

    const { userId, next } = await service.rotate('raw-token');

    expect(findUnique).toHaveBeenCalledWith({
      where: { tokenHash: sha256('raw-token') },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'token-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(userId).toBe(7);
    expect(create.mock.calls[0][0].data).toMatchObject({
      userId: 7,
      familyId: 'family-1',
      tokenHash: sha256(next.token),
    });
  });

  it('treats reuse of a burned token as theft and revokes the whole family', async () => {
    findUnique.mockResolvedValue({ ...activeToken, revokedAt: new Date() });

    await expect(service.rotate('raw-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: { familyId: 'family-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('revokes the family when two requests race with the same token', async () => {
    findUnique.mockResolvedValue(activeToken);
    updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(service.rotate('raw-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(updateMany).toHaveBeenLastCalledWith({
      where: { familyId: 'family-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects unknown and expired tokens', async () => {
    findUnique.mockResolvedValueOnce(null);
    await expect(service.rotate('unknown')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    findUnique.mockResolvedValueOnce({
      ...activeToken,
      expiresAt: new Date(Date.now() - 1000),
    });
    await expect(service.rotate('expired')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(create).not.toHaveBeenCalled();
  });

  it('revoke() revokes the whole session of the given token', async () => {
    findUnique.mockResolvedValue({ familyId: 'family-1' });

    await service.revoke('raw-token');

    expect(updateMany).toHaveBeenCalledWith({
      where: { familyId: 'family-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
