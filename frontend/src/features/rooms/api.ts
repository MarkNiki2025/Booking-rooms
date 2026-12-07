import { apiFetch } from "@/lib/api";
import type { NewRoom, Room, RoomChanges } from "./types";

/** Кімнати, учасником яких є поточний користувач. */
export function getRooms(): Promise<Room[]> {
  return apiFetch<Room[]>("/rooms");
}

/** Створити кімнату. Творець автоматично стає owner, вибрані користувачі — member. */
export function createRoom(data: NewRoom): Promise<Room> {
  return apiFetch<Room>("/rooms", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/** Змінити назву або опис (тільки owner і admin). */
export function updateRoom(roomId: number, changes: RoomChanges): Promise<Room> {
  return apiFetch<Room>(`/rooms/${roomId}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

/** Видалити кімнату (тільки owner і admin; з майбутніми бронюваннями бекенд не дасть). */
export async function deleteRoom(roomId: number): Promise<void> {
  await apiFetch<void>(`/rooms/${roomId}`, { method: "DELETE" });
}
