import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator.js';

export class CreateBookingDto {
  @IsInt()
  @Min(1)
  roomId!: number;

  @Trim()
  @IsString()
  @MinLength(1, { message: 'Enter a booking description.' })
  @MaxLength(500)
  description!: string;

  /** ISO-рядок з фронтенду → Date (через @Type і transform: true у ValidationPipe). */
  @Type(() => Date)
  @IsDate()
  startAt!: Date;

  @Type(() => Date)
  @IsDate()
  endAt!: Date;
}
