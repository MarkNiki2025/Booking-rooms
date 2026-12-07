import { apiFetch } from "@/lib/api";
import type { IUser } from "@/types/user";
import type { WithId } from "@/types";

interface UserDto {
  id: number;
  name: string;
  email: string;
}

/** Усі користувачі — для вибору учасників кімнати (GET /users). */
export async function getUsers(): Promise<WithId<IUser>[]> {
  const users = await apiFetch<UserDto[]>("/users");

  return users.map((user) => ({
    id: String(user.id),
    name: user.name,
    email: user.email,
  }));
}
