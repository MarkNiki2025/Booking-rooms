import { Button } from "@/components/ui/button";
import type { AuthUser } from "@/features/auth/types";

interface DashboardHeaderProps {
  user: AuthUser | null;
  onCreateRoom: () => void;
  onNewBooking: () => void;
  /** Бронювати можна лише в кімнатах, де ви owner або admin. */
  canCreateBooking: boolean;
}

function DashboardHeader({
  user,
  onCreateRoom,
  onNewBooking,
  canCreateBooking,
}: DashboardHeaderProps) {
  return (
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Hello, {user?.name || "User"}!
        </h1>

        <p className="mt-2 text-muted-foreground">
          Manage your meeting rooms and bookings.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={onCreateRoom}>Create Room</Button>
        <Button
          variant="outline"
          onClick={onNewBooking}
          disabled={!canCreateBooking}
          title={
            canCreateBooking
              ? undefined
              : "Only room owners and admins can create bookings"
          }
        >
          New Booking
        </Button>
      </div>
    </section>
  );
}

export default DashboardHeader;