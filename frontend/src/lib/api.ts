const API_URL: string =
  import.meta.env.VITE_API_URL ?? "http://localhost:3000";

const TOKEN_KEY = "accessToken";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

/** Помилка від бекенду з HTTP-статусом і зрозумілим текстом. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * NestJS повертає помилки як { statusCode, message, error },
 * де message — рядок або масив рядків (помилки валідації DTO).
 */
async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "message" in body) {
      const message = (body as { message: unknown }).message;
      if (Array.isArray(message)) return message.join(", ");
      if (typeof message === "string") return message;
    }
  } catch {
    // тіло не JSON — використаємо стандартний текст нижче
  }
  return response.statusText || "Request failed";
}

/** Чи протух JWT (з невеликим запасом, щоб не відправити токен, який закінчиться в дорозі). */
function isTokenExpired(token: string): boolean {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json) as { exp?: number };
    return typeof exp !== "number" || exp * 1000 - 10_000 <= Date.now();
  } catch {
    return true;
  }
}

// ---------- Оновлення access-токена ----------

let sessionExpiredHandler: (() => void) | null = null;

/** authService реєструє тут, що робити, коли сесія остаточно закінчилась (вийти з акаунта). */
export function onSessionExpired(handler: () => void): void {
  sessionExpiredHandler = handler;
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Отримати новий access-токен через POST /auth/refresh (refresh-токен їде в httpOnly cookie).
 * Повертає новий токен або null, якщо сесія закінчилась і треба логінитися заново.
 *
 * Refresh-токен одноразовий, тому два одночасні оновлення зламали б сесію
 * (сервер вирішить, що токен вкрали). Тому:
 *  - у межах вкладки всі, хто чекає, отримують результат одного запиту (refreshInFlight);
 *  - між вкладками оновлення йдуть по черзі (navigator.locks), і якщо інша вкладка
 *    вже оновила токен, ми просто беремо його з localStorage.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    const staleToken = getToken();
    refreshInFlight = withCrossTabLock(() => doRefresh(staleToken)).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if ("locks" in navigator) {
    return navigator.locks.request("auth-refresh", task);
  }
  return task();
}

async function doRefresh(staleToken: string | null): Promise<string | null> {
  const current = getToken();
  if (current && current !== staleToken && !isTokenExpired(current)) {
    return current; // інша вкладка вже оновила токен, поки ми чекали в черзі
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the backend running?");
  }

  if (response.status === 401) {
    clearToken();
    return null;
  }
  if (!response.ok) {
    throw new ApiError(response.status, await readErrorMessage(response));
  }

  const { accessToken } = (await response.json()) as { accessToken: string };
  setToken(accessToken);
  return accessToken;
}

// ---------- Запити до API ----------

export interface ApiOptions extends RequestInit {
  /**
   * true (за замовчуванням) — запит від імені користувача: додати access-токен,
   * а при 401 тихо оновити токен і повторити запит один раз.
   * false — для login/register/logout, де 401 означає саме помилку, а не протухлий токен.
   */
  auth?: boolean;
}

/** fetch до бекенду: JSON-заголовки, токен, автоматичне оновлення токена; при помилці кидає ApiError. */
export async function apiFetch<T>(
  path: string,
  { auth = true, ...options }: ApiOptions = {},
): Promise<T> {
  const send = async (token: string | null): Promise<Response> => {
    const headers = new Headers(options.headers);
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (auth && token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    try {
      return await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
        credentials: "include",
      });
    } catch {
      throw new ApiError(0, "Cannot reach the server. Is the backend running?");
    }
  };

  const sessionExpired = (): ApiError => {
    clearToken();
    sessionExpiredHandler?.();
    return new ApiError(401, "Your session has expired. Please log in again.");
  };

  let token = auth ? getToken() : null;
  let refreshed = false;

  // Токена немає або він уже протух — оновлюємо заздалегідь, не чекаючи 401.
  if (auth && (!token || isTokenExpired(token))) {
    token = await refreshAccessToken();
    refreshed = true;
    if (!token) throw sessionExpired();
  }

  let response = await send(token);

  // Сервер відхилив токен, який ми вважали живим — пробуємо оновити один раз.
  if (auth && response.status === 401 && !refreshed) {
    token = await refreshAccessToken();
    if (!token) throw sessionExpired();
    response = await send(token);
  }

  if (auth && response.status === 401) {
    throw sessionExpired();
  }

  if (!response.ok) {
    throw new ApiError(response.status, await readErrorMessage(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
