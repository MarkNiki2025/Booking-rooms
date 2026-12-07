import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface UserSummary {
  id: number;
  name: string;
  email: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Список користувачів для вибору учасників кімнати. Без хешів паролів і службових полів. */
  findAll(): Promise<UserSummary[]> {
    return this.prisma.users.findMany({
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
    });
  }
}
