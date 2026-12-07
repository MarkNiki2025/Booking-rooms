export type BookingStatus = "active" | "cancelled";

export interface IBooking {
  roomId: string;
  userId: string;
  description: string;
  startAt: Date;
  endAt: Date;
  status: BookingStatus;
  createdAt: Date;
  attendeeIds: string[];
}
