export type RoomMemberRole = "owner" | "admin" | "member";

/** Кімната так, як її повертає бекенд для поточного користувача (з його роллю). */
export interface Room {
  id: number;
  name: string;
  description: string;
  createdBy: number;
  /** ISO-дата створення. */
  createdAt: string;
  ownerName: string;
  memberRole: RoomMemberRole;
}

export interface NewRoom {
  name: string;
  description: string;
  /** Користувачі, яких додати з роллю member. Творець стає owner автоматично. */
  memberIds: number[];
}

export type RoomChanges = Pick<Room, "name" | "description">;
