/** Користувач, якого повертає бекенд (POST /auth/login, /auth/register, GET /auth/me). */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  /**
   * id у вигляді рядка. Кімнати й бронювання поки що працюють на Firestore
   * і чекають рядковий `uid`, як у Firebase. Прибрати, коли вони переїдуть на бекенд.
   */
  uid: string;
}

export interface AuthResponse {
  accessToken: string;
  user: Omit<AuthUser, "uid">;
}
