import { Type } from 'class-transformer';
import { IsDate, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator.js';

/** Кімнату бронювання змінити не можна — тільки опис і час. */
export class UpdateBookingDto {
  @Trim()
  @IsString()
  @MinLength(1, { message: 'Enter a booking description.' })
  @MaxLength(500)
  description!: string;

  @Type(() => Date)
  @IsDate()
  startAt!: Date;

  @Type(() => Date)
  @IsDate()
  endAt!: Date;
}
