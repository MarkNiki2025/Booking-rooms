-- DropForeignKey
ALTER TABLE "BookingAttendee" DROP CONSTRAINT "BookingAttendee_bookingId_fkey";

-- DropForeignKey
ALTER TABLE "Bookings" DROP CONSTRAINT "Bookings_roomId_fkey";

-- CreateIndex
CREATE INDEX "Bookings_roomId_startAt_idx" ON "Bookings"("roomId", "startAt");

-- CreateIndex
CREATE INDEX "BookingAttendee_userId_idx" ON "BookingAttendee"("userId");

-- AddForeignKey
ALTER TABLE "Bookings" ADD CONSTRAINT "Bookings_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingAttendee" ADD CONSTRAINT "BookingAttendee_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Бронювання не може закінчуватися раніше, ніж починається (Prisma такі перевірки не описує, тому тут вручну).
ALTER TABLE "Bookings" ADD CONSTRAINT "Bookings_endAt_after_startAt" CHECK ("endAt" > "startAt");
