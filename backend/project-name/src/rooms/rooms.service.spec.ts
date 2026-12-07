import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomAccessService } from './room-access.service.js';
import { RoomsService } from './rooms.service.js';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('Prisma error', {
    code,
    clientVersion: 'test',
  });

describe('RoomsService', () => {
  const room = {
    id: 5,
    name: 'Blue room',
    description: null as string | null,
    createdBy: 1,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    creator: { name: 'Alex' },
  };

  const roomMembers = { findMany: vi.fn(), findUnique: vi.fn() };
  const rooms = { create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const users = { count: vi.fn() };
  const bookings = { count: vi.fn() };
  const prisma = { roomMembers, rooms, users, bookings } as unknown as PrismaService;
  let service: RoomsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RoomsService(prisma, new RoomAccessService(prisma));
  });

  it('lists only rooms the user belongs to, with their role and the owner name', async () => {
    roomMembers.findMany.mockResolvedValue([{ role: 'ADMIN', room }]);

    const result = await service.findAllForUser(2);

    expect(roomMembers.findMany.mock.calls[0][0].where).toEqual({ userId: 2 });
    expect(result).toEqual([
      {
        id: 5,
        name: 'Blue room',
        description: '',
        createdBy: 1,
        createdAt: room.createdAt,
        ownerName: 'Alex',
        memberRole: 'admin',
      },
    ]);
  });

  it('hides rooms the user is not a member of', async () => {
    roomMembers.findUnique.mockResolvedValue(null);

    await expect(service.findOne(5, 2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a room with the creator as owner and the rest as members', async () => {
    users.count.mockResolvedValue(2);
    rooms.create.mockResolvedValue(room);

    const result = await service.create(1, {
      name: 'Blue room',
      description: '',
      memberIds: [1, 2, 3],
    });

    expect(users.count).toHaveBeenCalledWith({ where: { id: { in: [2, 3] } } });
    expect(rooms.create.mock.calls[0][0].data).toEqual({
      name: 'Blue room',
      description: null,
      createdBy: 1,
      members: {
        create: [
          { userId: 1, role: 'OWNER' },
          { userId: 2, role: 'MEMBER' },
          { userId: 3, role: 'MEMBER' },
        ],
      },
    });
    expect(result.memberRole).toBe('owner');
  });

  it('rejects unknown member ids', async () => {
    users.count.mockResolvedValue(1);

    await expect(
      service.create(1, { name: 'Blue room', memberIds: [2, 99] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(rooms.create).not.toHaveBeenCalled();
  });

  it('reports a duplicate room name as a conflict', async () => {
    rooms.create.mockRejectedValue(prismaError('P2002'));

    await expect(
      service.create(1, { name: 'Blue room' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets an admin rename a room', async () => {
    roomMembers.findUnique.mockResolvedValue({ role: 'ADMIN' });
    rooms.update.mockResolvedValue({ ...room, name: 'Green room' });

    const result = await service.update(5, 2, { name: 'Green room' });

    expect(rooms.update.mock.calls[0][0]).toMatchObject({
      where: { id: 5 },
      data: { name: 'Green room' },
    });
    expect(result.name).toBe('Green room');
    expect(result.memberRole).toBe('admin');
  });

  it('forbids plain members from editing or deleting', async () => {
    roomMembers.findUnique.mockResolvedValue({ role: 'MEMBER' });

    await expect(
      service.update(5, 3, { name: 'Hacked' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.remove(5, 3)).rejects.toBeInstanceOf(ForbiddenException);
    expect(rooms.update).not.toHaveBeenCalled();
    expect(rooms.delete).not.toHaveBeenCalled();
  });

  it('does not delete a room that still has upcoming active bookings', async () => {
    roomMembers.findUnique.mockResolvedValue({ role: 'OWNER' });
    bookings.count.mockResolvedValue(2);

    await expect(service.remove(5, 1)).rejects.toBeInstanceOf(ConflictException);
    expect(bookings.count).toHaveBeenCalledWith({
      where: {
        roomId: 5,
        status: { not: 'CANCELLED' },
        endAt: { gt: expect.any(Date) },
      },
    });
    expect(rooms.delete).not.toHaveBeenCalled();
  });

  it('deletes a room without bookings', async () => {
    roomMembers.findUnique.mockResolvedValue({ role: 'OWNER' });
    bookings.count.mockResolvedValue(0);
    rooms.delete.mockResolvedValue(room);

    await service.remove(5, 1);

    expect(rooms.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });
});
