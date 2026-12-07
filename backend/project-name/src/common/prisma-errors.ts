import { Prisma } from '@prisma/client';

/** Коди помилок Prisma, які ми перетворюємо на зрозумілі HTTP-відповіді. */
export const PrismaErrorCode = {
  /** Порушено унікальність (наприклад, email або назва кімнати вже зайняті). */
  UniqueConstraint: 'P2002',
  /** Запис для update/delete не знайдено. */
  RecordNotFound: 'P2025',
} as const;

export function isPrismaError(
  error: unknown,
  code: (typeof PrismaErrorCode)[keyof typeof PrismaErrorCode],
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}
