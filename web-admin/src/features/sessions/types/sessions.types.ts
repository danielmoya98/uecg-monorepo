export interface AdminSession {
  id: string
  userId: string
  deviceType: string
  deviceName: string | null
  ipAddress: string | null
  userAgent: string | null
  lastActiveAt: string
  createdAt: string
  hasPush: boolean
  isCurrent: boolean
  user: { fullName: string; email: string; status: string; role: string | null }
}

export interface AdminSessionsResponse {
  data: AdminSession[]
  meta: { total: number; page: number; limit: number; totalPages: number; allSessions: number }
}

export interface SessionFilters {
  deviceType?: 'WEB' | 'MOBILE' | ''
}
