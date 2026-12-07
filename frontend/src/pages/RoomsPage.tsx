import { useMemo, useState } from "react";
import { DoorOpen, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAppData } from "@/context/AppDataContext";
import { createRoom, deleteRoom, updateRoom } from "@/features/rooms/api";
import CreateRoomModal from "@/features/rooms/components/CreateRoomModal";
import EditRoomModal from "@/features/rooms/components/EditRoomModal";
import RoomCard from "@/features/rooms/components/RoomCard";
import { canManageRoom } from "@/features/rooms/permissions";
import type { NewRoom, Room, RoomChanges } from "@/features/rooms/types";

export default function RoomsPage() {
  const { rooms, loading, users, refreshData } = useAppData();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const filteredRooms = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return rooms.filter((room) =>
      room.name.toLowerCase().includes(normalizedSearch)
    );
  }, [rooms, search]);

  async function handleCreate(data: NewRoom) {
    await createRoom(data);
    await refreshData();
  }

  async function handleEdit(changes: RoomChanges) {
    if (!editingRoom) return;
    await updateRoom(editingRoom.id, changes);
    await refreshData();
  }

  async function handleDelete(roomId: number) {
    await deleteRoom(roomId);
    await refreshData();
  }

  return (
    <main className="min-h-screen bg-muted/30 p-6 md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Meeting Rooms
            </h1>
            <p className="mt-2 text-muted-foreground">
              Browse and manage meeting rooms you belong to.
            </p>
          </div>

          <Button
            onClick={() => setCreateOpen(true)}
            className="gap-2"
          >
            <Plus size={17} />
            Create Room
          </Button>
        </section>

        <section aria-label="Search meeting rooms">
          <div className="relative max-w-md">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Search room names"
              placeholder="Search rooms..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9"
            />
          </div>
        </section>

        <section>
          <div className="mb-5">
            <h2 className="text-xl font-semibold">Your rooms</h2>
            <p className="text-sm text-muted-foreground">
              {filteredRooms.length}{" "}
              {filteredRooms.length === 1 ? "room" : "rooms"}
              {search.trim() ? " found" : " available"}
            </p>
          </div>

          {loading ? (
            <p className="py-12 text-center text-muted-foreground" aria-live="polite">
              Loading meeting rooms...
            </p>
          ) : filteredRooms.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <div className="mb-4 rounded-2xl bg-primary/10 p-4 text-primary">
                  <DoorOpen size={30} aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold">
                  {search.trim() ? "No rooms found" : "No meeting rooms yet"}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {search.trim()
                    ? "Try another search term."
                    : "Create a room or ask to be added to one."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredRooms.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  canManage={canManageRoom(room)}
                  onEdit={() => setEditingRoom(room)}
                  onDelete={() => handleDelete(room.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <CreateRoomModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
        users={users}
      />

      {editingRoom && (
        <EditRoomModal
          key={editingRoom.id}
          open
          room={editingRoom}
          onClose={() => setEditingRoom(null)}
          onSave={handleEdit}
        />
      )}
    </main>
  );
}
