/**
 * Для фронтенду статусів два: PENDING і CONFIRMED у базі означають «active».
 * Зараз бронювання одразу створюються як CONFIRMED; PENDING лишено на майбутнє.
 */
export type BookingState = 'active' | 'cancelled';

export interface BookingResponse {
  id: number;
  roomId: number;
  userId: number;
  description: string;
  startAt: Date;
  endAt: Date;
  status: BookingState;
  createdAt: Date;
  attendeeIds: number[];
}
