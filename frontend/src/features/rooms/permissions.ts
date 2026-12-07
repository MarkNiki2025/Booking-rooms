import type { Room } from "./types";

/**
 * Хто може редагувати й видаляти кімнату та керувати її бронюваннями.
 * Те саме правило перевіряє бекенд — тут воно лише для того, щоб не показувати зайві кнопки.
 */
export function canManageRoom(room: Pick<Room, "memberRole">): boolean {
  return room.memberRole === "owner" || room.memberRole === "admin";
}
