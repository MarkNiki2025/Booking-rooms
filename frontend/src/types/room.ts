export type RoomMemberRole = "owner" | "admin" | "member";

export interface IRoom {
  name: string;
  description: string;
  /** id творця кімнати (рядком, як і id користувача в AuthUser.uid). */
  createdBy: string;
  /** Дата створення у форматі ISO, як її повертає бекенд. */
  createdAt: string;
  nameOfOwner: string;
}

export interface IRoomMember {
  uid: string;
  role: RoomMemberRole;
  addedAt: string;
}
