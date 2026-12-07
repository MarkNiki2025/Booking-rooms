import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, RoomMemberRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateRoomDto } from './dto/create-room.dto.js';
import type { UpdateRoomDto } from './dto/update-room.dto.js';
import type { RoomResponse, RoomRole } from './rooms.types.js';

const roomSelect = {
  id: true,
  name: true,
  description: true,
  createdBy: true,
  createdAt: true,
  creator: { select: { name: true } },
} as const;

type SelectedRoom = Prisma.RoomsGetPayload<{ select: typeof roomSelect }>;

const managerRoles: RoomMemberRole[] = [
  RoomMemberRole.OWNER,
  RoomMemberRole.ADMIN,
];

function toResponse(room: SelectedRoom, role: RoomMemberRole): RoomResponse {
  return {
    id: room.id,
    name: room.name,
    description: room.description ?? '',
    createdBy: room.createdBy,
    createdAt: room.createdAt,
    ownerName: room.creator.name,
    memberRole: role.toLowerCase() as RoomRole,
  };
}

function isPrismaError(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

const nameTaken = () =>
  new ConflictException('A room with this name already exists.');

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Кімнати, учасником яких є користувач (нові — першими). */
  async findAllForUser(userId: number): Promise<RoomResponse[]> {
    const memberships = await this.prisma.roomMembers.findMany({
      where: { userId },
      select: { role: true, room: { select: roomSelect } },
      orderBy: { room: { createdAt: 'desc' } },
    });

    return memberships.map(({ room, role }) => toResponse(room, role));
  }

  async findOne(roomId: number, userId: number): Promise<RoomResponse> {
    const membership = await this.prisma.roomMembers.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { role: true, room: { select: roomSelect } },
    });

    // Не учасник = «не знайдено»: так чужі кімнати не видно навіть за id.
    if (!membership) {
      throw new NotFoundException('Room not found.');
    }

    return toResponse(membership.room, membership.role);
  }

  async create(userId: number, input: CreateRoomDto): Promise<RoomResponse> {
    const memberIds = [...new Set(input.memberIds ?? [])].filter(
      (id) => id !== userId,
    );

    if (memberIds.length > 0) {
      const existing = await this.prisma.users.count({
        where: { id: { in: memberIds } },
      });
      if (existing !== memberIds.length) {
        throw new BadRequestException('Some selected users do not exist.');
      }
    }

    try {
      // Кімната і всі учасники створюються одним запитом — або все, або нічого.
      const room = await this.prisma.rooms.create({
        data: {
          name: input.name,
          description: input.description || null,
          createdBy: userId,
          members: {
            create: [
              { userId, role: RoomMemberRole.OWNER },
              ...memberIds.map((id) => ({
                userId: id,
                role: RoomMemberRole.MEMBER,
              })),
            ],
          },
        },
        select: roomSelect,
      });

      return toResponse(room, RoomMemberRole.OWNER);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw nameTaken();
      throw error;
    }
  }

  async update(
    roomId: number,
    userId: number,
    input: UpdateRoomDto,
  ): Promise<RoomResponse> {
    const role = await this.assertCanManage(roomId, userId);

    try {
      const room = await this.prisma.rooms.update({
        where: { id: roomId },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.description !== undefined && {
            description: input.description || null,
          }),
        },
        select: roomSelect,
      });

      return toResponse(room, role);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw nameTaken();
      if (isPrismaError(error, 'P2025')) {
        throw new NotFoundException('Room not found.');
      }
      throw error;
    }
  }

  async remove(roomId: number, userId: number): Promise<void> {
    await this.assertCanManage(roomId, userId);

    // Майбутні активні бронювання не видаляємо мовчки — їх треба спершу скасувати.
    const upcoming = await this.prisma.bookings.count({
      where: {
        roomId,
        status: { not: BookingStatus.CANCELLED },
        endAt: { gt: new Date() },
      },
    });
    if (upcoming > 0) {
      throw new ConflictException(
        'This room has upcoming bookings. Cancel them before deleting the room.',
      );
    }

    try {
      // Учасники, минулі й скасовані бронювання видаляються автоматично (onDelete: Cascade).
      await this.prisma.rooms.delete({ where: { id: roomId } });
    } catch (error) {
      if (isPrismaError(error, 'P2025')) {
        throw new NotFoundException('Room not found.');
      }
      throw error;
    }
  }

  /** Керувати кімнатою можуть тільки OWNER і ADMIN. Повертає роль користувача. */
  private async assertCanManage(
    roomId: number,
    userId: number,
  ): Promise<RoomMemberRole> {
    const membership = await this.prisma.roomMembers.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { role: true },
    });

    if (!membership) {
      throw new NotFoundException('Room not found.');
    }
    if (!managerRoles.includes(membership.role)) {
      throw new ForbiddenException(
        'Only room owners and admins can manage this room.',
      );
    }

    return membership.role;
  }
}
