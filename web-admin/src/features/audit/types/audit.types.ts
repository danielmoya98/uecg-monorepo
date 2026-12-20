export interface AuditLogUser {
  fullName: string;
  email: string;
  role?: { name: string } | null;
}

export type HistoryKind = 'DATA' | 'ENROLLMENT' | 'GRADE' | 'ATTENDANCE' | 'DISCIPLINE' | 'DEPARTURE';

/** Un dato que cambió. `masked`: consta que cambió, sin su valor. */
export interface FieldChange {
  field: string;
  before?: unknown;
  after?: unknown;
  masked?: true;
}

export interface AuditChange {
  id: string;
  entity: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  label: string | null;
  diff: FieldChange[];
  studentName?: string | null;
}

export interface HistoryItem {
  id: string;
  at: string;
  kind: HistoryKind;
  title: string;
  detail?: string | null;
  actor: { name: string; role: string | null } | null;
  changes?: AuditChange[];
}

export interface HistoryPage {
  items: HistoryItem[];
  nextCursor: string | null;
}

export interface AuditLog {
  id: string;
  createdAt: string;
  method: string;
  route: string;
  statusCode: number;
  ipAddress: string | null;
  user: AuditLogUser | null;
  category?: string | null;
  action?: string | null;
  description?: string | null;
  actorRole?: string | null;
  actorLabel?: string | null;
  /** Registros cuyos datos cambió esta acción (modo auditor). */
  changeCount?: number;
}

export interface AuditMeta {
  total: number;
  totalPages: number;
}

export interface AuditResponse {
  data: AuditLog[];
  meta: AuditMeta;
}

export interface AuditFilters {
  category?: string;
  method?: string;
  result?: 'SUCCESS' | 'ERROR' | '';
  /** «yes»: solo acciones que cambiaron datos. */
  changes?: string;
  role?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export interface AuditQueryParams extends AuditFilters {
  page: number;
  limit: number;
  search?: string;
}

export interface AuditFilterOptions {
  categories: string[];
  roles: string[];
  actors: { id: string; label: string; role: string | null; count: number }[];
}
