import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import type { Room } from "@/features/rooms/types";

interface MeetingRoomsSectionProps {
  rooms: Room[];
}

function MeetingRoomsSection({ rooms }: MeetingRoomsSectionProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 lg:col-span-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Meeting Rooms</h2>

        <Button variant="outline" onClick={() => navigate("/rooms")}>
          View All
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {rooms.slice(0, 4).map((room) => (
          <Card key={room.id}>
            <CardHeader>
              <CardTitle>{room.name}</CardTitle>
              <CardDescription>{room.description}</CardDescription>
            </CardHeader>

            <CardContent>
              <p className="text-sm text-muted-foreground">
                Created by: {room.ownerName}
              </p>
            </CardContent>
          </Card>
        ))}

        {rooms.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No meeting rooms available.
          </p>
        )}
      </div>
    </div>
  );
}

export default MeetingRoomsSection;