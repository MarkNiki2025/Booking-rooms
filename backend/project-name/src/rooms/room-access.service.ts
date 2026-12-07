import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoomMemberRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

/** Клієнт Prisma: звичайний або всередині транзакції. */
type Db = Prisma.TransactionClient;

interface AccessMessages {
  /** Що відповісти, якщо користувач не учасник кімнати (404 — не розкриваємо, що вона існує). */
  notFound?: string;
  /** Що відповісти звичайному member, якому потрібні права owner/admin (403). */
  forbidden?: string;
}

/** Хто може редагувати кімнату й керувати її бронюваннями. */
export function canManage(role: RoomMemberRole): boolean {
  return role === RoomMemberRole.OWNER || role === RoomMemberRole.ADMIN;
}

/**
 * Єдине місце, де перевіряється доступ до кімнати.
 * Використовується і кімнатами, і бронюваннями — щоб правило не розійшлося.
 */
@Injectable()
export class RoomAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Роль користувача в кімнаті або null, якщо він не учасник. */
  async getRole(
    roomId: number,
    userId: number,
    db: Db = this.prisma,
  ): Promise<RoomMemberRole | null> {
    const membership = await db.roomMembers.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { role: true },
    });
    return membership?.role ?? null;
  }

  /** Будь-який учасник кімнати. Повертає його роль. */
  async assertMember(
    roomId: number,
    userId: number,
    messages: AccessMessages = {},
    db: Db = this.prisma,
  ): Promise<RoomMemberRole> {
    const role = await this.getRole(roomId, userId, db);
    if (!role) {
      throw new NotFoundException(messages.notFound ?? 'Room not found.');
    }
    return role;
  }

  /** Тільки owner або admin. Повертає роль. */
  async assertManager(
    roomId: number,
    userId: number,
    messages: AccessMessages = {},
    db: Db = this.prisma,
  ): Promise<RoomMemberRole> {
    const role = await this.assertMember(roomId, userId, messages, db);
    if (!canManage(role)) {
      throw new ForbiddenException(
        messages.forbidden ??
          'Only room owners and admins can manage this room.',
      );
    }
    return role;
  }
}
