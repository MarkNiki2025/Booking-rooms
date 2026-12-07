import { useAuth } from "@/context/AuthContext";
import { useAppData } from "@/context/AppDataContext";

import DashboardHeader from "@/features/dashboard/components/DashBoardHeader";
import DashboardStats from "@/features/dashboard/components/DashBoardStats";
import MeetingRoomsSection from "@/features/dashboard/components/MeetingRoomSection";
import UpcomingBookingsSection from "@/features/dashboard/components/UpComingBookingSection";
import { useState } from "react";
import CreateRoomModal from "@/features/dashboard/components/CreateRoomModal";
import { createRoom } from "@/features/dashboard/services/createRoom";
import CreateBookingDialog from "@/features/bookings/components/CreateBookingDialog";
import { createBooking, type BookingInput } from "@/service/bookingService";

function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { rooms, bookings, loading: dataLoading,users, refreshData } = useAppData();
  const [dashboardTime] = useState(() => Date.now());
  const [isOpen, setOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const handleOpen = () => {
    setOpen(true);
  }

  const handleClose = () => {
    setOpen(false);
  }

  const handleCreateRoom = async (data: {
    name: string;
    description: string;
    members: string[];
    }) => {
    if (!user) throw new Error("You must be signed in to create a room.");
    await createRoom(data);
    await refreshData();
    handleClose();
  };

  const handleCreateBooking = async (input: BookingInput) => {
    if (!user) throw new Error("You must be signed in to create a booking.");
    await createBooking(input);
    await refreshData();
    setBookingOpen(false);
  };

  // Створювати бронювання можна лише в кімнатах, де користувач owner або admin.
  const manageableRooms = rooms.filter(
    (room) => room.memberRole === "owner" || room.memberRole === "admin"
  );

  if (authLoading || dataLoading) {
    return <p>Loading...</p>;
  }

  const myBookings = bookings.filter(
    (booking) => booking.userId === user?.uid
  );

  const upcomingBookings = myBookings
    .filter(
      (booking) =>
        booking.startAt.getTime() > dashboardTime &&
        booking.status !== "cancelled"
    )
    .sort(
      (a, b) =>
        a.startAt.getTime() - b.startAt.getTime()
    );

  return (
    <main className="min-h-screen bg-muted/30 p-6 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <DashboardHeader
          user={user}
          onOpen={handleOpen}
          onNewBooking={() => setBookingOpen(true)}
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
      {isOpen ? <CreateRoomModal  open={isOpen}
                                  onClose={handleClose}
                                  onCreate={handleCreateRoom}
                                  users={users}/>
      : null}
      {bookingOpen ? (
        <CreateBookingDialog
          open
          rooms={manageableRooms}
          onClose={() => setBookingOpen(false)}
          onCreate={handleCreateBooking}
        />
      ) : null}
    </main>
  );
}

export default DashboardPage;