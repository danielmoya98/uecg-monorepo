export interface User {
  id: string
  fullName: string
  email: string
  role: 'SUPER_ADMIN' | 'DIRECTOR' | 'DOCENTE' | 'PADRE' | string
  status: 'ACTIVE' | 'INACTIVE'
  createdAt?: string
}

export interface UserPaginationMeta {
  total: number
  totalPages: number
  currentPage: number
  limit: number
}

export interface UsersResponse {
  data: User[]
  meta: UserPaginationMeta
}

export interface CreateUserPayload {
  fullName: string
  email: string
  passwordRaw: string
  role: string
}

export interface UpdateUserPayload {
  fullName: string
  role: string
}

/** Lo que una persona tiene a cargo en las gestiones abiertas (antes de darla de baja). */
export interface StaffResponsibilities {
  assignments: { id: string; subject: string; classroom: string }[]
  advisorOf: { id: string; classroom: string }[]
  activeSubstitutions: number
  isDirectorTitular: boolean
}
