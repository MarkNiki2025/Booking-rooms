import { useState } from "react";

import { useAppData } from "@/context/AppDataContext";
import { useAuth } from "@/context/AuthContext";
import { createBooking } from "@/features/bookings/api";
import CreateBookingDialog from "@/features/bookings/components/CreateBookingDialog";
import type { BookingInput } from "@/features/bookings/types";
import DashboardHeader from "@/features/dashboard/components/DashBoardHeader";
import DashboardStats from "@/features/dashboard/components/DashBoardStats";
import MeetingRoomsSection from "@/features/dashboard/components/MeetingRoomSection";
import UpcomingBookingsSection from "@/features/dashboard/components/UpComingBookingSection";
import { createRoom } from "@/features/rooms/api";
import CreateRoomModal from "@/features/rooms/components/CreateRoomModal";
import { canManageRoom } from "@/features/rooms/permissions";
import type { NewRoom } from "@/features/rooms/types";

function DashboardPage() {
  const { user } = useAuth();
  const { rooms, bookings, users, loading, refreshData } = useAppData();
  // Фіксуємо «зараз» один раз, щоб рендер був чистим (без Date.now() всередині).
  const [now] = useState(() => Date.now());
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);

  async function handleCreateRoom(data: NewRoom) {
    await createRoom(data);
    await refreshData();
    setRoomModalOpen(false);
  }

  async function handleCreateBooking(input: BookingInput) {
    await createBooking(input);
    await refreshData();
    setBookingDialogOpen(false);
  }

  if (loading) {
    return <p className="p-6 text-muted-foreground">Loading...</p>;
  }

  const manageableRooms = rooms.filter(canManageRoom);
  const myBookings = bookings.filter((booking) => booking.userId === user?.id);
  const upcomingBookings = myBookings
    .filter(
      (booking) =>
        booking.status !== "cancelled" && booking.startAt.getTime() > now
    )
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  return (
    <main className="min-h-screen bg-muted/30 p-6 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <DashboardHeader
          user={user}
          onCreateRoom={() => setRoomModalOpen(true)}
          onNewBooking={() => setBookingDialogOpen(true)}
          canCreateBooking={manageableRooms.length > 0}
        />

        <DashboardStats
          roomsCount={rooms.length}
          bookingsCount={bookings.length}
          myBookingsCount={myBookings.length}
          upcomingBookingsCount={upcomingBookings.length}
        />

        <section className="grid gap-6 lg:grid-cols-3">
          <MeetingRoomsSection rooms={rooms} />

          <UpcomingBookingsSection
            bookings={upcomingBookings.slice(0, 5)}
            rooms={rooms}
          />
        </section>
      </div>

      {roomModalOpen && (
        <CreateRoomModal
          open
          users={users}
          onClose={() => setRoomModalOpen(false)}
          onCreate={handleCreateRoom}
        />
      )}

      {bookingDialogOpen && (
        <CreateBookingDialog
          open
          rooms={manageableRooms}
          onClose={() => setBookingDialogOpen(false)}
          onCreate={handleCreateBooking}
        />
      )}
    </main>
  );
}

export default DashboardPage;
