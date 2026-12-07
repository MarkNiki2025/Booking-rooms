export interface AuthenticatedUser {
  id: number;
  name: string;
  email: string;
  createdAt: Date;
}

export interface JwtPayload {
  sub: number;
  email: string;
}

/** Те, що бачить клієнт у тілі відповіді. */
export interface AuthResponse {
  accessToken: string;
  user: AuthenticatedUser;
}

/** Внутрішній результат входу: refresh-токен контролер кладе в cookie, а не в тіло. */
export interface AuthSession extends AuthResponse {
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}
