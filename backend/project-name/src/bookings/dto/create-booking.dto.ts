import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateBookingDto {
  @IsInt()
  @Min(1)
  roomId!: number;

  @Transform(trim)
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
