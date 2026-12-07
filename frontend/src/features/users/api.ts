import { apiFetch } from "@/lib/api";
import type { UserSummary } from "./types";

/** Усі користувачі — для вибору учасників кімнати. */
export function getUsers(): Promise<UserSummary[]> {
  return apiFetch<UserSummary[]>("/users");
}
