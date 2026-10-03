export interface RoleDistributionItem {
  role: string
  count: number
}

export interface AccountStatusSummary {
  active: number
  inactive: number
  pendingPasswordChange: number
}

export interface InstitutionSummary {
  id: string
  rueCode: string
  name: string
  directorName?: string | null
  directorEmail?: string | null
  activeYear?: number | null
  activeYearStatus?: string | null
}

export interface ServicesHealth {
  database: string
  dbLatency: string
  redis: string
  apiUptime: string
  nodeVersion: string
  environment: string
  serverTime: string
}

export interface RecentAuditLog {
  id: string
  method: string
  route: string
  statusCode: number
  ipAddress?: string | null
  userAgent?: string | null
  createdAt: string
  user?: {
    fullName: string
    email: string
    role?: string | null
  } | null
}

export interface SystemAlert {
  type: 'warning' | 'info' | 'critical'
  message: string
}

export interface RootStats {
  accounts: number
  roles: number
  dbSize: string
  status: 'ONLINE' | 'OFFLINE' | string
  latency?: string
  roleDistribution?: RoleDistributionItem[]
  accountStatus?: AccountStatusSummary
  institutionSummary?: InstitutionSummary | null
  servicesHealth?: ServicesHealth
  recentAuditLogs?: RecentAuditLog[]
  systemAlerts?: SystemAlert[]
}

export interface GlobalStats {
  students: number
  teachers: number
  classrooms: number
  lastSync: string
}

export interface TeacherStats {
  nextClassTime: string
  nextSubject: string
  nextGroup: string
  studentsCount: number
  attendanceStatus: string
  currentTrimester: string
}
