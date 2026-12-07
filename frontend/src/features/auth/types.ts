/** Користувач, якого повертає бекенд (POST /auth/login, /auth/register, GET /auth/me). */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  /** ISO-дата реєстрації. */
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}
