/** Tarea delegada vigente (sus permisos ya están sumados en `permissions`). */
export interface ActiveDelegation {
  id: string;
  task: string;
  label: string;
  link: string;
  expiresAt: Date;
}

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
  permissions: string[];
  sessionId?: string;
  delegations?: ActiveDelegation[];
}
