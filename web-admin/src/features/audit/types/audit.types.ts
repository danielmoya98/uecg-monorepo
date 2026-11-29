export interface AuditLogUser {
  fullName: string;
  email: string;
  role?: { name: string } | null;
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
