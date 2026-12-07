export type BookingStatus = "active" | "cancelled";

export interface Booking {
  id: number;
  roomId: number;
  userId: number;
  description: string;
  startAt: Date;
  endAt: Date;
  status: BookingStatus;
  createdAt: Date;
  attendeeIds: number[];
}

export interface BookingInput {
  roomId: number;
  description: string;
  startAt: Date;
  endAt: Date;
}

/** Що можна змінити в наявному бронюванні (кімнату — ні). */
export type BookingChanges = Pick<BookingInput, "description" | "startAt" | "endAt">;
