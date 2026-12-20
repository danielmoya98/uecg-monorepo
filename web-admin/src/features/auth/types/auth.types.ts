export interface AuthUser {
  id: string
  fullName: string
  email: string
  role: string
  permissions: string[]
  /** Tareas delegadas vigentes (sus permisos ya están en `permissions`). */
  delegations?: ActiveDelegation[]
}

export interface ActiveDelegation {
  id: string
  task: string
  label: string
  /** Pantalla del panel donde se hace. */
  link: string
  expiresAt: string
}

/** POST /auth/setup-initial-director: primer director + datos de la institución. */
export interface SetupInitialDirectorPayload {
  fullName: string
  email: string
  password: string
  ci?: string
  phone?: string
  rueCode: string
  institutionName: string
  dependencyType: string
  department: string
  municipality: string
  district: string
  address: string
  institutionPhone?: string
  institutionEmail?: string
  foundedYear?: number
  shifts: string[]
  levels: string[]
  schedulingMode: string
  enableQrAttendance: boolean
  lateToleranceMinutes: number
  absentToleranceMinutes: number
}

export interface LoginResponse {
  status: 'SUCCESS' | 'SETUP_REQUIRED'

  message?: string

  setupToken?: string

  user?: AuthUser
}

export interface LoginPayload {
  email: string
  password: string
}
