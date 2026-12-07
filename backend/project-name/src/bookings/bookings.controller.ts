import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/types/auth.types.js';
import { BookingsService } from './bookings.service.js';
import type { BookingResponse } from './bookings.types.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<BookingResponse[]> {
    return this.bookingsService.findAllForUser(user.id);
  }

  @Post()
  create(
    @Body() body: CreateBookingDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingResponse> {
    return this.bookingsService.create(user.id, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateBookingDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingResponse> {
    return this.bookingsService.update(id, user.id, body);
  }

  /** Окремі дії замість DELETE: бронювання не видаляються, а отримують статус «cancelled». */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingResponse> {
    return this.bookingsService.cancel(id, user.id);
  }

  @Post(':id/join')
  @HttpCode(HttpStatus.OK)
  join(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingResponse> {
    return this.bookingsService.join(id, user.id);
  }
}
