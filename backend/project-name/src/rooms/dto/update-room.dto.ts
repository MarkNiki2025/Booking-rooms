import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator.js';

/** Усі поля необов'язкові: змінюється лише те, що прийшло. */
export class UpdateRoomDto {
  @Trim()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
