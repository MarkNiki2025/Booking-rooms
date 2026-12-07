import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator.js';

export class CreateRoomDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  /** id користувачів, яких додати в кімнату з роллю MEMBER. Творець додається сам як OWNER. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  memberIds?: number[];
}
