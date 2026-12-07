import { ApiError, apiFetch, clearToken, getToken, setToken } from "@/lib/api";
import type { AuthResponse, AuthUser } from "../types/auth";

type AuthListener = (user: AuthUser | null) => void;

const listeners = new Set<AuthListener>();
let logoutTimer: ReturnType<typeof setTimeout> | undefined;

function toAuthUser(user: AuthResponse["user"]): AuthUser {
  return { ...user, uid: String(user.id) };
}

function notify(user: AuthUser | null): void {
  listeners.forEach((listener) => listener(user));
}

/** Час закінчення токена (мс) з поля exp у JWT, або null, якщо прочитати не вдалося. */
function getTokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json) as { exp?: number };
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Автоматично розлогінити, коли токен протухне (бекенд видає його на 1 годину). */
function scheduleAutoLogout(token: string): void {
  clearTimeout(logoutTimer);
  const expiresAt = getTokenExpiry(token);
  if (expiresAt === null) return;
  logoutTimer = setTimeout(() => {
    void logoutUser();
  }, Math.max(expiresAt - Date.now(), 0));
}

function startSession(response: AuthResponse): AuthUser {
  setToken(response.accessToken);
  scheduleAutoLogout(response.accessToken);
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
  });
  return startSession(response);
}

export async function logoutUser(): Promise<void> {
  clearTimeout(logoutTimer);
  clearToken();
  notify(null);
}

/**
 * Хто зараз увійшов: перевіряє збережений токен через GET /auth/me.
 * Якщо токена немає або бекенд його відхилив (401), повертає null і видаляє токен.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = getToken();
  if (!token) return null;

  try {
    const user = await apiFetch<AuthResponse["user"]>("/auth/me");
    scheduleAutoLogout(token);
    return toAuthUser(user);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearToken();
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
