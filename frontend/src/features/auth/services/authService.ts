import {
  ApiError,
  apiFetch,
  clearToken,
  onSessionExpired,
  setToken,
} from "@/lib/api";
import type { AuthResponse, AuthUser } from "../types/auth";

type AuthListener = (user: AuthUser | null) => void;

const listeners = new Set<AuthListener>();

function toAuthUser(user: AuthResponse["user"]): AuthUser {
  return { ...user, uid: String(user.id) };
}

function notify(user: AuthUser | null): void {
  listeners.forEach((listener) => listener(user));
}

// Коли refresh-токен теж закінчився або його відкликали, api.ts повідомить сюди,
// і ProtectedRoute перекине користувача на /login.
onSessionExpired(() => notify(null));

function startSession(response: AuthResponse): AuthUser {
  // access-токен зберігаємо самі; refresh-токен бекенд поклав у httpOnly cookie
  setToken(response.accessToken);
  const user = toAuthUser(response.user);
  notify(user);
  return user;
}

export async function registerUser(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const response = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: fullName, email, password }),
    auth: false,
  });
  return startSession(response);
}

export async function loginUser(
  email: string,
  password: string,
): Promise<AuthUser> {
  const response = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    auth: false,
  });
  return startSession(response);
}

/** Вихід: бекенд відкликає refresh-токен і видаляє cookie. Локально чистимо access-токен у будь-якому разі. */
export async function logoutUser(): Promise<void> {
  try {
    await apiFetch<void>("/auth/logout", { method: "POST", auth: false });
  } catch (error) {
    console.warn("Logout request failed:", error);
  } finally {
    clearToken();
    notify(null);
  }
}

/**
 * Хто зараз увійшов. apiFetch сам оновить access-токен через refresh-cookie,
 * якщо його немає або він протух. Якщо сесії немає — null.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const user = await apiFetch<AuthResponse["user"]>("/auth/me");
    return toAuthUser(user);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

/**
 * Підписка на вхід/вихід — так само, як працював Firebase onAuthStateChanged:
 * callback викликається одразу з поточним користувачем, а потім при кожному login/logout.
 */
export function subscribeToAuthChanges(callback: AuthListener): () => void {
  listeners.add(callback);

  getCurrentUser()
    .then((user) => {
      if (listeners.has(callback)) callback(user);
    })
    .catch((error: unknown) => {
      console.error("Failed to restore session:", error);
      if (listeners.has(callback)) callback(null);
    });

  return () => {
    listeners.delete(callback);
  };
}
