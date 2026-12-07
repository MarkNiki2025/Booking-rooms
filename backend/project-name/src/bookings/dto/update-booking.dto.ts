import { Transform, Type } from 'class-transformer';
import { IsDate, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Кімнату бронювання змінити не можна — тільки опис і час. */
export class UpdateBookingDto {
  @Transform(trim)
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
