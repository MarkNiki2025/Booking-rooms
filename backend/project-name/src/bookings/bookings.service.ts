import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, RoomMemberRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { BookingResponse } from './bookings.types.js';
import type { CreateBookingDto } from './dto/create-booking.dto.js';
import type { UpdateBookingDto } from './dto/update-booking.dto.js';

const bookingSelect = {
  id: true,
  roomId: true,
  userId: true,
  description: true,
  startAt: true,
  endAt: true,
  status: true,
  createdAt: true,
  bookingAttendances: { select: { userId: true } },
} as const;

type SelectedBooking = Prisma.BookingsGetPayload<{
  select: typeof bookingSelect;
}>;

/** Клієнт Prisma всередині транзакції. */
type Tx = Prisma.TransactionClient;

function toResponse(booking: SelectedBooking): BookingResponse {
  return {
    id: booking.id,
    roomId: booking.roomId,
    userId: booking.userId,
    description: booking.description ?? '',
    startAt: booking.startAt,
    endAt: booking.endAt,
    status: booking.status === BookingStatus.CANCELLED ? 'cancelled' : 'active',
    createdAt: booking.createdAt,
    attendeeIds: booking.bookingAttendances.map(({ userId }) => userId),
  };
}

function assertValidTimes(startAt: Date, endAt: Date): void {
  if (endAt.getTime() <= startAt.getTime()) {
    throw new BadRequestException(
      'The end time must be later than the start time.',
    );
  }
  if (startAt.getTime() <= Date.now()) {
    throw new BadRequestException('A booking must start in the future.');
  }
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Усі бронювання кімнат, учасником яких є користувач (від найближчих). */
  async findAllForUser(userId: number): Promise<BookingResponse[]> {
    const bookings = await this.prisma.bookings.findMany({
      where: { room: { members: { some: { userId } } } },
      select: bookingSelect,
      orderBy: { startAt: 'asc' },
    });

    return bookings.map(toResponse);
  }

  /** Створити бронювання. Можуть лише owner і admin кімнати. */
  async create(
    userId: number,
    input: CreateBookingDto,
  ): Promise<BookingResponse> {
    assertValidTimes(input.startAt, input.endAt);

    return this.prisma.$transaction(async (tx) => {
      await this.assertRoomManager(tx, input.roomId, userId, 'Room not found.');
      await this.lockRoom(tx, input.roomId);
      await this.assertNoOverlap(tx, input.roomId, input.startAt, input.endAt);

      const booking = await tx.bookings.create({
        data: {
          roomId: input.roomId,
          userId,
          description: input.description,
          startAt: input.startAt,
          endAt: input.endAt,
          status: BookingStatus.CONFIRMED,
          // Автор одразу стає учасником, як було і у Firestore-версії.
          bookingAttendances: { create: [{ userId }] },
        },
        select: bookingSelect,
      });

      return toResponse(booking);
    });
  }

  /** Змінити опис і час. Можуть лише owner і admin; скасоване не редагується. */
  async update(
    bookingId: number,
    userId: number,
    input: UpdateBookingDto,
  ): Promise<BookingResponse> {
    assertValidTimes(input.startAt, input.endAt);

    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findBookingOrThrow(tx, bookingId);
      await this.assertRoomManager(
        tx,
        existing.roomId,
        userId,
        'Booking not found.',
      );

      if (existing.status === BookingStatus.CANCELLED) {
        throw new BadRequestException('A cancelled booking cannot be edited.');
      }

      await this.lockRoom(tx, existing.roomId);
      await this.assertNoOverlap(
        tx,
        existing.roomId,
        input.startAt,
        input.endAt,
        bookingId,
      );

      const booking = await tx.bookings.update({
        where: { id: bookingId },
        data: {
          description: input.description,
          startAt: input.startAt,
          endAt: input.endAt,
        },
        select: bookingSelect,
      });

      return toResponse(booking);
    });
  }

  /** Скасувати. Можуть лише owner і admin. Повторне скасування нічого не змінює. */
  async cancel(bookingId: number, userId: number): Promise<BookingResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findBookingOrThrow(tx, bookingId);
      await this.assertRoomManager(
        tx,
        existing.roomId,
        userId,
        'Booking not found.',
      );

      const booking = await tx.bookings.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CANCELLED },
        select: bookingSelect,
      });

      return toResponse(booking);
    });
  }

  /** Приєднатися до бронювання. Може будь-який учасник кімнати. */
  async join(bookingId: number, userId: number): Promise<BookingResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findBookingOrThrow(tx, bookingId);

      const membership = await tx.roomMembers.findUnique({
        where: { roomId_userId: { roomId: existing.roomId, userId } },
        select: { role: true },
      });
      if (!membership) {
        throw new NotFoundException('Booking not found.');
      }
      if (existing.status === BookingStatus.CANCELLED) {
        throw new BadRequestException('You cannot join a cancelled booking.');
      }

      // upsert: якщо вже учасник — нічого не міняємо і не падаємо.
      await tx.bookingAttendee.upsert({
        where: { bookingId_userId: { bookingId, userId } },
        create: { bookingId, userId },
        update: {},
      });

      const booking = await tx.bookings.findUniqueOrThrow({
        where: { id: bookingId },
        select: bookingSelect,
      });
      return toResponse(booking);
    });
  }

  private async findBookingOrThrow(tx: Tx, bookingId: number) {
    const booking = await tx.bookings.findUnique({
      where: { id: bookingId },
      select: { roomId: true, status: true },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found.');
    }
    return booking;
  }

  /**
   * Не учасник кімнати → 404 (не розкриваємо, що кімната чи бронювання існують).
   * Звичайний member → 403.
   */
  private async assertRoomManager(
    tx: Tx,
    roomId: number,
    userId: number,
    notFoundMessage: string,
  ): Promise<void> {
    const membership = await tx.roomMembers.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { role: true },
    });

    if (!membership) {
      throw new NotFoundException(notFoundMessage);
    }
    if (membership.role === RoomMemberRole.MEMBER) {
      throw new ForbiddenException(
        'Only room owners and admins can manage bookings.',
      );
    }
  }

  /**
   * Блокуємо рядок кімнати до кінця транзакції. Два одночасні бронювання тієї самої
   * кімнати виконуються по черзі, тому перевірка перетину нижче не може «проскочити».
   */
  private async lockRoom(tx: Tx, roomId: number): Promise<void> {
    const rows = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM "Rooms" WHERE "id" = ${roomId} FOR UPDATE
    `;
    if (rows.length === 0) {
      throw new NotFoundException('Room not found.');
    }
  }

  /** Інтервали [start, end) перетинаються, якщо existing.start < end і existing.end > start. */
  private async assertNoOverlap(
    tx: Tx,
    roomId: number,
    startAt: Date,
    endAt: Date,
    excludeBookingId?: number,
  ): Promise<void> {
    const overlapping = await tx.bookings.count({
      where: {
        roomId,
        status: { not: BookingStatus.CANCELLED },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
        ...(excludeBookingId !== undefined && {
          id: { not: excludeBookingId },
        }),
      },
    });

    if (overlapping > 0) {
      throw new ConflictException(
        'This room already has an active booking during that time.',
      );
    }
  }
}
