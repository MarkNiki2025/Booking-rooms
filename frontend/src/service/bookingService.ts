import { ApiError, apiFetch } from "@/lib/api";
import type { BookingStatus, IBooking } from "@/types/booking";
import type { WithId } from "@/types";

/** Перетин бронювань за часом (бекенд відповідає 409). */
export class BookingConflictError extends Error {
  constructor(message = "This room already has an active booking during that time.") {
    super(message);
    this.name = "BookingConflictError";
  }
}

export interface BookingInput {
  roomId: string;
  description: string;
  startAt: Date;
  endAt: Date;
}

/** Бронювання у форматі бекенду (/bookings). */
interface BookingDto {
  id: number;
  roomId: number;
  userId: number;
  description: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  createdAt: string;
  attendeeIds: number[];
}

function toBooking(booking: BookingDto): WithId<IBooking> {
  return {
    id: String(booking.id),
    roomId: String(booking.roomId),
    userId: String(booking.userId),
    description: booking.description,
    startAt: new Date(booking.startAt),
    endAt: new Date(booking.endAt),
    status: booking.status,
    createdAt: new Date(booking.createdAt),
    attendeeIds: booking.attendeeIds.map(String),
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
function validateBookingDetails(
  description: string,
  startAt: Date,
  endAt: Date
): void {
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

/** Бронювання всіх кімнат, учасником яких є поточний користувач. */
export async function getBookings(): Promise<WithId<IBooking>[]> {
  const bookings = await apiFetch<BookingDto[]>("/bookings");
  return bookings.map(toBooking);
}

/** Створити бронювання (тільки owner/admin кімнати). Повертає id нового бронювання. */
export async function createBooking(input: BookingInput): Promise<string> {
  if (!input.roomId.trim()) throw new Error("Select a meeting room.");
  validateBookingDetails(input.description, input.startAt, input.endAt);

  const booking = await withConflictError(
    apiFetch<BookingDto>("/bookings", {
      method: "POST",
      body: JSON.stringify({
        roomId: Number(input.roomId),
        description: input.description.trim(),
        startAt: input.startAt.toISOString(),
        endAt: input.endAt.toISOString(),
      }),
    })
  );
  return String(booking.id);
}

/** Змінити опис і час (тільки owner/admin, не для скасованих). */
export async function updateBooking(
  bookingId: string,
  input: Pick<BookingInput, "description" | "startAt" | "endAt">
): Promise<void> {
  validateBookingDetails(input.description, input.startAt, input.endAt);

  await withConflictError(
    apiFetch<BookingDto>(`/bookings/${encodeURIComponent(bookingId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        description: input.description.trim(),
        startAt: input.startAt.toISOString(),
        endAt: input.endAt.toISOString(),
      }),
    })
  );
}

/** Скасувати бронювання (тільки owner/admin). */
export async function cancelBooking(bookingId: string): Promise<void> {
  await apiFetch<BookingDto>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    { method: "POST" }
  );
}

/** Приєднатися до бронювання (будь-який учасник кімнати). */
export async function joinBooking(bookingId: string): Promise<void> {
  await apiFetch<BookingDto>(
    `/bookings/${encodeURIComponent(bookingId)}/join`,
    { method: "POST" }
  );
}
