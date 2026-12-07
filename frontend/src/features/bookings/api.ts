import { ApiError, apiFetch } from "@/lib/api";
import type {
  Booking,
  BookingChanges,
  BookingInput,
  BookingStatus,
} from "./types";

/** Перетин бронювань за часом (бекенд відповідає 409). */
export class BookingConflictError extends Error {
  constructor(
    message = "This room already has an active booking during that time."
  ) {
    super(message);
    this.name = "BookingConflictError";
  }
}

/** Бронювання так, як воно приходить у JSON: дати — рядками. */
interface BookingDto extends Omit<Booking, "startAt" | "endAt" | "createdAt"> {
  startAt: string;
  endAt: string;
  createdAt: string;
  status: BookingStatus;
}

function toBooking(dto: BookingDto): Booking {
  return {
    ...dto,
    startAt: new Date(dto.startAt),
    endAt: new Date(dto.endAt),
    createdAt: new Date(dto.createdAt),
  };
}

/** Перекласти 409 від бекенду в BookingConflictError, решту помилок — як є. */
async function withConflictError<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      throw new BookingConflictError(error.message);
    }
    throw error;
  }
}

/** Ті самі перевірки, що й на бекенді, — щоб показати помилку без зайвого запиту. */
function validateBookingDetails({ description, startAt, endAt }: BookingChanges): void {
  if (!description.trim()) throw new Error("Enter a booking description.");
  if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime())) {
    throw new Error("Enter a valid booking date and time.");
  }
  if (endAt.getTime() <= startAt.getTime()) {
    throw new Error("The end time must be later than the start time.");
  }
  if (startAt.getTime() <= Date.now()) {
    throw new Error("A booking must start in the future.");
  }
}

function toRequestBody(input: BookingChanges & { roomId?: number }): string {
  return JSON.stringify({
    ...input,
    description: input.description.trim(),
    startAt: input.startAt.toISOString(),
    endAt: input.endAt.toISOString(),
  });
}

/** Бронювання всіх кімнат, учасником яких є поточний користувач. */
export async function getBookings(): Promise<Booking[]> {
  const bookings = await apiFetch<BookingDto[]>("/bookings");
  return bookings.map(toBooking);
}

/** Створити бронювання (тільки owner/admin кімнати). */
export async function createBooking(input: BookingInput): Promise<Booking> {
  validateBookingDetails(input);
  const booking = await withConflictError(
    apiFetch<BookingDto>("/bookings", {
      method: "POST",
      body: toRequestBody(input),
    })
  );
  return toBooking(booking);
}

/** Змінити опис і час (тільки owner/admin, не для скасованих). */
export async function updateBooking(
  bookingId: number,
  changes: BookingChanges
): Promise<Booking> {
  validateBookingDetails(changes);
  const booking = await withConflictError(
    apiFetch<BookingDto>(`/bookings/${bookingId}`, {
      method: "PATCH",
      body: toRequestBody(changes),
    })
  );
  return toBooking(booking);
}

/** Скасувати бронювання (тільки owner/admin). */
export async function cancelBooking(bookingId: number): Promise<Booking> {
  return toBooking(
    await apiFetch<BookingDto>(`/bookings/${bookingId}/cancel`, {
      method: "POST",
    })
  );
}

/** Приєднатися до бронювання (будь-який учасник кімнати). */
export async function joinBooking(bookingId: number): Promise<Booking> {
  return toBooking(
    await apiFetch<BookingDto>(`/bookings/${bookingId}/join`, {
      method: "POST",
    })
  );
}
