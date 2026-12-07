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

export interface AuthResponse {
  accessToken: string;
  user: AuthenticatedUser;
}
