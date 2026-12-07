import { ArrowLeft, CalendarClock } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAppData } from "@/context/AppDataContext";

const ROLE_LABELS = { owner: "Owner", admin: "Admin", member: "Member" } as const;

function formatRange(start: Date, end: Date): string {
  const date = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(start);
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${date}, ${time.format(start)} – ${time.format(end)}`;
}

function RoomDetailsPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { rooms, bookings, loading } = useAppData();

  if (loading) {
    return <p className="p-6 text-muted-foreground">Loading...</p>;
  }

  const room = rooms.find((item) => item.id === Number(roomId));

  if (!room) {
    return (
      <main className="mx-auto max-w-3xl space-y-4 p-6 md:p-10">
        <h1 className="text-2xl font-bold">Room not found</h1>
        <p className="text-muted-foreground">
          It may have been deleted, or you are not a member of it.
        </p>
        <Button variant="outline" onClick={() => navigate("/rooms")}>
          Back to rooms
        </Button>
      </main>
    );
  }

  const roomBookings = bookings
    .filter((booking) => booking.roomId === room.id)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  return (
    <main className="min-h-screen bg-muted/30 p-6 md:p-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <Button
          variant="ghost"
          className="gap-2"
          onClick={() => navigate("/rooms")}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          All rooms
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{room.name}</CardTitle>
            <CardDescription>
              {room.description || "No description provided."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>Created by {room.ownerName}</p>
            <p>Your role: {ROLE_LABELS[room.memberRole]}</p>
          </CardContent>
        </Card>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Bookings</h2>

          {roomBookings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This room has no bookings yet.
            </p>
          ) : (
            roomBookings.map((booking) => (
              <Card key={booking.id}>
                <CardContent className="flex items-start justify-between gap-4 py-4">
                  <div className="space-y-1">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <CalendarClock size={16} aria-hidden="true" />
                      {formatRange(booking.startAt, booking.endAt)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {booking.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-xs">
                    {booking.status === "active" ? "Active" : "Cancelled"}
                  </span>
                </CardContent>
              </Card>
            ))
          )}
        </section>
      </div>
    </main>
  );
}

export default RoomDetailsPage;
