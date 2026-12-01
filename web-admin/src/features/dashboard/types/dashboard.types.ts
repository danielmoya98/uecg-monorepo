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
  category?: string | null
  description?: string | null
  actorLabel?: string | null
  actorRole?: string | null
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

export interface RootSecurity {
  failedLogins24h: number
  activeSessions: number
  mobileSessions: number
  webSessions: number
}

export interface RootCommunications {
  pushDevices: number
  noticesLast7d: number
  lastNotice: {
    title: string
    createdAt: string
    recipientsCount: number
    pushSent: number
    pushFailed: number
  } | null
}

export interface RootIntegrations {
  firebase: boolean
  encryptionKeyDedicated: boolean
}

export interface ActivityDay {
  day: string
  total: number
  errors: number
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
  security?: RootSecurity
  communications?: RootCommunications
  integrations?: RootIntegrations
  activity7d?: ActivityDay[]
}

export interface GlobalStats {
  students: number
  teachers: number
  assignedTeachers?: number
  totalTeachers?: number
  classrooms: number
  lastSync: string
  pending?: {
    enrollmentsInReview: number
    dataUpdates: number
    gradeChanges: number
    citations: number
    justifications: number
  }
  today?: {
    departures: number
    attendance: {
      present: number
      late: number
      absent: number
      partial?: number
      escapes?: number
      excused: number
      total: number
      rate: number | null
    }
  }
}

export interface TeacherStats {
  nextClassTime: string
  nextSubject: string
  nextGroup: string
  studentsCount: number
  attendanceStatus: string
  currentTrimester: string
  // Extras (el API los envía desde la versión nueva; opcionales por compatibilidad)
  nextClassDay?: string | null
  classesToday?: number
  pendingAttendance?: number
  todaySchedule?: TeacherTodayClass[]
  pendingGrades?: Array<{
    assignmentId: string
    subject: string
    group: string
    missing: number
    total: number
  }>
  /** IN_SESSION: hay clases. VACATION: sin agenda; resultado de la última gestión. */
  mode?: 'IN_SESSION' | 'VACATION'
  upcomingYear?: { year: number; startDate: string } | null
  nextYearLoad?: TeacherLoadItem[]
  yearSummary?: TeacherYearSummary | null
}

export interface TeacherLoadItem {
  subject: string
  group: string
  level: string
}

/** Resultado de una gestión para el docente (GET /dashboard/teacher/summary). */
export interface TeacherYearSummary {
  year: { id: string; year: number; status: 'PLANNING' | 'ACTIVE' | 'CLOSED' }
  studentsCount: number
  outcomes: { promoted: number; retained: number; graduated: number; pending: number }
  attendance: {
    total: number
    present: number
    late: number
    absent: number
    excused: number
    rate: number | null
  }
  courses: Array<{
    assignmentId: string
    subject: string
    group: string
    level: string
    students: number
    average: number | null
    approved: number
    failed: number
  }>
}

export interface TeacherTodayClass {
  id: string
  startTime: string
  endTime: string
  subject: string
  group: string
  status: 'DONE' | 'NOW' | 'UPCOMING'
  attendanceTaken: boolean
}
