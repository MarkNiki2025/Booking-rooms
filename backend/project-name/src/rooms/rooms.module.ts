import { Module } from '@nestjs/common';
import { RoomAccessService } from './room-access.service.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';

// PrismaModule глобальний, тому імпортувати його тут не треба.
@Module({
  controllers: [RoomsController],
  providers: [RoomsService, RoomAccessService],
  // Правила доступу до кімнат потрібні й модулю бронювань.
  exports: [RoomAccessService],
})
export class RoomsModule {}
