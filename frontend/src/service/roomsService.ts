import { apiFetch } from "@/lib/api";
import type { IRoom, RoomMemberRole } from "@/types/room";
import type { WithId } from "@/types";

/** Кімната разом з роллю поточного користувача в ній. */
export type AccessibleRoom = WithId<IRoom> & {
  memberRole: RoomMemberRole;
};

export interface NewRoom {
  name: string;
  description: string;
  /** id вибраних користувачів (рядками, як у списку users). */
  members: string[];
}

/** Кімната у форматі бекенду (GET/POST/PATCH /rooms). */
interface RoomDto {
  id: number;
  name: string;
  description: string;
  createdBy: number;
  createdAt: string;
  ownerName: string;
  memberRole: RoomMemberRole;
}

function toAccessibleRoom(room: RoomDto): AccessibleRoom {
  return {
    id: String(room.id),
    name: room.name,
    description: room.description,
    createdBy: String(room.createdBy),
    createdAt: room.createdAt,
    nameOfOwner: room.ownerName,
    memberRole: room.memberRole,
  };
}

/** Кімнати, учасником яких є поточний користувач. */
export async function getRooms(): Promise<AccessibleRoom[]> {
  const rooms = await apiFetch<RoomDto[]>("/rooms");
  return rooms.map(toAccessibleRoom);
}

/** Створити кімнату. Творець автоматично стає owner, вибрані користувачі — member. */
export async function createRoom(data: NewRoom): Promise<AccessibleRoom> {
  const room = await apiFetch<RoomDto>("/rooms", {
    method: "POST",
    body: JSON.stringify({
      name: data.name,
      description: data.description,
      memberIds: data.members.map(Number).filter(Number.isInteger),
    }),
  });
  return toAccessibleRoom(room);
}

/** Змінити назву/опис. Бекенд дозволяє це тільки owner і admin. */
export async function updateRoom(
  roomId: string,
  changes: Pick<IRoom, "name" | "description">,
): Promise<AccessibleRoom> {
  const room = await apiFetch<RoomDto>(`/rooms/${encodeURIComponent(roomId)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
  return toAccessibleRoom(room);
}

/** Видалити кімнату (тільки owner і admin; кімнату з бронюваннями бекенд не видалить). */
export async function deleteRoom(roomId: string): Promise<void> {
  await apiFetch<void>(`/rooms/${encodeURIComponent(roomId)}`, {
    method: "DELETE",
  });
}
