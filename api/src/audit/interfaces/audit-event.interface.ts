import type { ChangeDraft } from '../../prisma/audit-capture';

export interface AuditEvent {
  userId: string | null;

  method: string;

  route: string;

  statusCode: number;

  ipAddress: string;

  userAgent: string;

  payload?: any;

  errorMsg?: string;

  category?: string;

  action?: string;

  description?: string;

  actorRole?: string | null;

  actorLabel?: string | null;

  /** Datos que cambió la acción (modo auditor). */
  changes?: ChangeDraft[];

  timestamp: Date;
}
