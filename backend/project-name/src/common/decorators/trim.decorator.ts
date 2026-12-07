import { Transform } from 'class-transformer';

/** Обрізати пробіли на краях рядка до валідації (працює з ValidationPipe({ transform: true })). */
export function Trim(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}
