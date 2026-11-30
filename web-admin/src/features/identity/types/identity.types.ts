export interface Option {
  value: string
  label: string
}

export interface Student {
  id: string
  names: string
  lastNamePaterno: string
  lastNameMaterno?: string
  ci?: string
  rudeCode?: string
}

export interface Classroom {
  id: string
  grade: string
  section: string
  shift: string
  level: string
}

export interface AcademicYear {
  id: string
  year: number
  status: 'PLANNING' | 'ACTIVE' | 'CLOSED'
}

export interface Enrollment {
  id: string
  student: Student
  classroom: Classroom
  academicYear: AcademicYear
}

/** ACTIVE: vigente · REVOKED: anulado · NOT_ISSUED: nunca emitido. */
export type CarnetStatus = 'ACTIVE' | 'REVOKED' | 'NOT_ISSUED'

export type CarnetIssueReason = 'EMISION' | 'LOTE' | 'REPOSICION_PERDIDA' | 'REPOSICION_DETERIORO' | 'REVOCACION'

export type CarnetReissueReason = 'PERDIDA' | 'DETERIORO'

export interface CarnetHistoryEntry {
  id: string
  version: number
  reason: CarnetIssueReason
  note: string | null
  createdAt: string
  issuedBy: string | null
}

export interface QRAccessResult {
  isActive: boolean
  qr: string | null
  status?: CarnetStatus
  version?: number
  /** CI legible (en la base está cifrado). */
  ci?: string | null
  issuesCount?: number
  history?: CarnetHistoryEntry[]
  message?: string
}

export interface MassExportFilters {
  level?: string
  classroomId?: string
}

export interface ExportReadyPayload {
  message: string
  fileName: string
}
