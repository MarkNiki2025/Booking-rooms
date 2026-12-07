export type RoomRole = 'owner' | 'admin' | 'member';

/** Кімната так, як її бачить конкретний користувач (з його роллю в ній). */
export interface RoomResponse {
  id: number;
  name: string;
  description: string;
  createdBy: number;
  createdAt: Date;
  ownerName: string;
  memberRole: RoomRole;
}
