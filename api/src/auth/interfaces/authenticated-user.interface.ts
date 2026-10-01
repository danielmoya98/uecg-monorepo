export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
  permissions: string[];
  sessionId?: string;
}
