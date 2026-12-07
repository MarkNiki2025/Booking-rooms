import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomAccessService } from '../rooms/room-access.service.js';
import { BookingsService } from './bookings.service.js';

const HOUR = 60 * 60 * 1000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR);

describe('BookingsService', () => {
  const storedBooking = {
    id: 9,
    roomId: 5,
    userId: 1,
    description: 'Planning',
    startAt: inHours(1),
    endAt: inHours(2),
    status: 'CONFIRMED',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    bookingAttendances: [{ userId: 1 }],
  };

  const bookings = {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const roomMembers = { findUnique: vi.fn() };
  const bookingAttendee = { upsert: vi.fn() };
  const $queryRaw = vi.fn();

  const tx = { bookings, roomMembers, bookingAttendee, $queryRaw };
  const prisma = {
    ...tx,
    $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  } as unknown as PrismaService;
  let service: BookingsService;

  beforeEach(() => {
    vi.clearAllMocks();
    $queryRaw.mockResolvedValue([{ id: 5 }]);
    bookings.count.mockResolvedValue(0);
    service = new BookingsService(prisma, new RoomAccessService(prisma));
  });

  it('lists bookings from rooms the user belongs to, in API format', async () => {
    bookings.findMany.mockResolvedValue([storedBooking]);

    const result = await service.findAllForUser(3);

    expect(bookings.findMany.mock.calls[0][0].where).toEqual({
      room: { members: { some: { userId: 3 } } },
    });
    expect(result[0]).toMatchObject({
      id: 9,
      status: 'active',
      attendeeIds: [1],
    });
  });

  it('lets an owner create a booking: locks the room, checks overlap, adds the author as attendee', async () => {
    roomMembers.findUnique.mockResolvedValue({ role: 'OWNER' });
    bookings.create.mockResolvedValue(storedBooking);

    const startAt = inHours(1);
    const endAt = inHours(2);
    const result = await service.create(1, {
      roomId: 5,
      description: 'Planning',
      startAt,
      endAt,
    });

    expect($queryRaw).toHaveBeenCalled();
    expect(bookings.count).toHaveBeenCalledWith({
      where: {
        roomId: 5,
        status: { not: 'CANCELLED' },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
    });
    expect(bookings.create.mock.calls[0][0].data).toMatchObject({
      roomId: 5,
      userId: 1,
      status: 'CONFIRMED',
      bookingAttendances: { create: [{ userId: 1 }] },
    });
    expect(result.status).toBe('active');
  });

  it('rejects an overlapping booking', async () => {
    roomMembers.findUnique.mockResolvedValue({ role: 'ADMIN' });
    bookings.count.mockResolvedValue(1);

    await expect(
      service.create(1, {
        roomId: 5,
        description: 'Planning',
        startAt: inHours(1),
        endAt: inHours(2),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('rejects bookings in the past or with the end before the start', async () => {
    await expect(
      service.create(1, {
        roomId: 5,
        description: 'Late',
        startAt: inHours(-2),
        endAt: inHours(-1),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.create(1, {
        roomId: 5,
        description: 'Backwards',
        startAt: inHours(3),
        endAt: inHours(2),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('forbids plain members from creating, and hides rooms from non-members', async () => {
    const input = {
      roomId: 5,
      description: 'Planning',
      startAt: inHours(1),
      endAt: inHours(2),
    };

    roomMembers.findUnique.mockResolvedValueOnce({ role: 'MEMBER' });
    await expect(service.create(2, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    roomMembers.findUnique.mockResolvedValueOnce(null);
    await expect(service.create(2, input)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('excludes the booking itself from the overlap check when editing', async () => {
    bookings.findUnique.mockResolvedValue({ roomId: 5, status: 'CONFIRMED' });
    roomMembers.findUnique.mockResolvedValue({ role: 'OWNER' });
    bookings.update.mockResolvedValue(storedBooking);

    await service.update(9, 1, {
      description: 'Planning v2',
      startAt: inHours(1),
      endAt: inHours(3),
    });

    expect(bookings.count.mock.calls[0][0].where.id).toEqual({ not: 9 });
  });

  it('does not edit a cancelled booking', async () => {
    bookings.findUnique.mockResolvedValue({ roomId: 5, status: 'CANCELLED' });
    roomMembers.findUnique.mockResolvedValue({ role: 'OWNER' });

    await expect(
      service.update(9, 1, {
        description: 'x',
        startAt: inHours(1),
        endAt: inHours(2),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(bookings.update).not.toHaveBeenCalled();
  });

  it('cancels by setting the status, not deleting', async () => {
    bookings.findUnique.mockResolvedValue({ roomId: 5, status: 'CONFIRMED' });
    roomMembers.findUnique.mockResolvedValue({ role: 'ADMIN' });
    bookings.update.mockResolvedValue({ ...storedBooking, status: 'CANCELLED' });

    const result = await service.cancel(9, 2);

    expect(bookings.update).toHaveBeenCalledWith({
      where: { id: 9 },
      data: { status: 'CANCELLED' },
      select: expect.any(Object),
    });
    expect(result.status).toBe('cancelled');
  });

  it('lets any room member join an active booking', async () => {
    bookings.findUnique.mockResolvedValue({ roomId: 5, status: 'CONFIRMED' });
    roomMembers.findUnique.mockResolvedValue({ role: 'MEMBER' });
    bookings.findUniqueOrThrow.mockResolvedValue({
      ...storedBooking,
      bookingAttendances: [{ userId: 1 }, { userId: 3 }],
    });

    const result = await service.join(9, 3);

    expect(bookingAttendee.upsert).toHaveBeenCalledWith({
      where: { bookingId_userId: { bookingId: 9, userId: 3 } },
      create: { bookingId: 9, userId: 3 },
      update: {},
    });
    expect(result.attendeeIds).toEqual([1, 3]);
  });

  it('does not let non-members join, or anyone join a cancelled booking', async () => {
    bookings.findUnique.mockResolvedValue({ roomId: 5, status: 'CONFIRMED' });
    roomMembers.findUnique.mockResolvedValueOnce(null);
    await expect(service.join(9, 4)).rejects.toBeInstanceOf(NotFoundException);

    bookings.findUnique.mockResolvedValue({ roomId: 5, status: 'CANCELLED' });
    roomMembers.findUnique.mockResolvedValueOnce({ role: 'MEMBER' });
    await expect(service.join(9, 3)).rejects.toBeInstanceOf(BadRequestException);

    expect(bookingAttendee.upsert).not.toHaveBeenCalled();
  });
});
