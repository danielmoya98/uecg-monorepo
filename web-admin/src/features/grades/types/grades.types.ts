import type { Subject } from '@/features/subjects/types/subjects.types'

export interface Grade {
  id?: string
  scoreSer: number | null
  scoreSaber: number | null
  scoreHacer: number | null
  scoreAuto: number | null
  recoveryScore: number | null
  finalScore?: number | null
}

export interface Student {
  id: string
  names: string
  lastNamePaterno: string
  lastNameMaterno: string
}

export interface Enrollment {
  id: string
  student: Student
}

export interface StudentGradeRowData {
  enrollmentId: string
  student: Student
  grade: Grade | null
  /** Nota definitiva de la materia en los otros trimestres; `null` si aún no tiene. */
  otherTrimesters?: { order: number; finalScore: number | null }[]
}

export interface GradeInput {
  ser: string
  saber: string;
  hacer: string;
  auto: string;
  recovery: string;
}

export interface UpsertGradePayload {
  enrollmentId: string
  teacherAssignmentId: string
  trimesterId: string
  scoreSer?: number | null
  scoreSaber?: number | null
  scoreHacer?: number | null
  scoreAuto?: number | null
  recoveryScore?: number | null
}

export interface BulkGradesPayload {
  teacherAssignmentId: string
  trimesterId: string
  grades: Array<{
    enrollmentId: string
    scoreSer?: number | null
    scoreSaber?: number | null
    scoreHacer?: number | null
    scoreAuto?: number | null
    recoveryScore?: number | null
    status?: string
  }>
}

export interface ChangeRequestPayload {
  gradeId: string
  reason: string
  proposedSer?: number | null
  proposedSaber?: number | null
  proposedHacer?: number | null
  proposedAuto?: number | null
  proposedRecovery?: number | null
}

export interface ChangeRequest {
  id: string
  createdAt: string
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  proposedSer?: number | null
  proposedSaber?: number | null
  proposedHacer?: number | null
  proposedAuto?: number | null
  proposedRecovery?: number | null
  rejectionReason?: string | null
  documentFileId?: string | null
  /** Quien pidió el cambio: el titular o, durante una suplencia, el suplente. */
  requestedBy?: { id: string; fullName: string | null }
  grade: {
    id: string
    scoreSer: number | null
    scoreSaber: number | null
    scoreHacer: number | null
    scoreAuto: number | null
    recoveryScore: number | null
    finalScore: number | null
    enrollment: {
      student: Student
    }
    teacherAssignment: {
      subject: Subject
      teacher: {
        id: string
        fullName: string
      }
      classroom?: { grade: string; section: string; level: string }
    }
    trimester: {
      id: string
      name: string
    }
  }
}

export type AssessmentDimension = 'SER' | 'SABER' | 'HACER' | 'AUTOEVALUACION'

/** ACTIVITY: actividad con entrega (se avisa a los estudiantes). ASSESSMENT: valoración en clase. */
export type ContinuousItemKind = 'ACTIVITY' | 'ASSESSMENT'

/** Estado de cada estudiante en una actividad. PENDING = sin registrar todavía. */
export type ContinuousScoreStatus = 'DELIVERED' | 'NOT_DELIVERED' | 'EXEMPT' | 'PENDING'

export interface ContinuousAssessmentItem {
  id: string
  teacherAssignmentId: string
  trimesterId: string
  dimension: AssessmentDimension
  kind: ContinuousItemKind
  title: string
  description?: string | null
  maxScore: number
  activityDate: string
  dueDate?: string | null
  createdAt: string
  _count?: {
    scores: number
  }
  /** Conteo por estado de los estudiantes inscritos. */
  statusCounts?: Record<ContinuousScoreStatus, number>
}

export interface ContinuousAssessmentScore {
  id: string
  continuousItemId: string
  enrollmentId: string
  score: number | null
  status: ContinuousScoreStatus
  feedback?: string | null
  enrollment: {
    id: string
    student: Student
  }
}

export interface CreateContinuousItemPayload {
  teacherAssignmentId: string
  trimesterId: string
  dimension: AssessmentDimension
  title: string
  description?: string
  maxScore?: number
  kind?: ContinuousItemKind
  /** YYYY-MM-DD; por defecto hoy. */
  activityDate?: string
  /** YYYY-MM-DD; solo actividades con entrega. */
  dueDate?: string
}

/** Otro curso donde el docente da la misma materia. */
export interface CopyTarget {
  id: string
  classroom: { level: string; grade: string; section: string; shift: string }
  /** Por qué no se puede copiar ahí (trimestre cerrado, suplencia); `null` si se puede. */
  blocked: string | null
  items: { title: string; dimension: AssessmentDimension; activityDate: string }[]
}

export interface CopyContinuousItemsPayload {
  teacherAssignmentId: string
  trimesterId: string
  targets: {
    teacherAssignmentId: string
    items: { itemId: string; activityDate: string; dueDate?: string }[]
  }[]
}

export interface RecordContinuousScoresPayload {
  scores: Array<{
    enrollmentId: string
    status: ContinuousScoreStatus
    score?: number | null
    feedback?: string
  }>
}

export interface StudentContinuousSummary {
  enrollmentId: string
  studentName: string
  serAvg: number
  saberAvg: number
  hacerAvg: number
  autoAvg: number
  totalCalculated: number
  isConsolidated: boolean
}

export interface ContinuousSummaryResponse {
  teacherAssignmentId: string
  trimesterId: string
  itemsCount: {
    SER: number
    SABER: number
    HACER: number
    AUTOEVALUACION: number
  }
  studentSummaries: StudentContinuousSummary[]
}

export type ExtensionStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED'

export interface GradeSubmissionExtension {
  id: string
  teacherId: string
  teacherAssignmentId?: string | null
  trimesterId: string
  reason: string
  expiresAt: string
  status: ExtensionStatus
  grantedById: string
  createdAt: string
  teacher?: {
    id: string
    fullName: string
    email: string
  }
  teacherAssignment?: {
    id: string
    subject: {
      name: string
    }
    classroom: {
      grade: string
      section: string
      level: string
    }
  } | null
  trimester?: {
    id: string
    name: string
  }
  grantedBy?: {
    id: string
    fullName: string
  }
}

export interface CreateGradeExtensionPayload {
  teacherId: string
  teacherAssignmentId?: string
  trimesterId: string
  reason: string
  expiresAt: string
}

export interface PreSieSubjectScore {
  scoreSer: number | null
  scoreSaber: number | null
  scoreHacer: number | null
  scoreAuto: number | null
  totalScore: number | null
  recoveryScore: number | null
  finalScore: number | null
  status: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO'
  notes: string[]
}

export interface PreSieStudentRow {
  enrollmentId: string
  studentId: string
  rudeCode?: string
  fullName: string
  studentStatus: string
  subjects: Record<string, PreSieSubjectScore>
  overallStatus: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO'
}

export interface PreSieConsistencyIssue {
  severity: 'CRITICO' | 'ADVERTENCIA'
  studentName: string
  studentRude?: string
  subjectName: string
  message: string
}

export interface PreSieMatrixResponse {
  classroomId: string
  classroomName: string
  gradeLevel: string
  section: string
  trimesterId: string
  trimesterName: string
  subjects: Array<{
    id: string
    name: string
    teacherName: string
    assignmentId: string
  }>
  students: PreSieStudentRow[]
  consistencySummary: {
    overallStatus: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO'
    totalStudents: number
    totalGradesExpected: number
    compliantGrades: number
    warningCount: number
    criticalCount: number
    issues: PreSieConsistencyIssue[]
  }
}

export type ExtensionRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export interface GradeExtensionRequest {
  id: string
  teacherId: string
  teacherAssignmentId?: string | null
  trimesterId: string
  reason: string
  requestedUntil?: string | null
  status: ExtensionRequestStatus
  resolutionNote?: string | null
  resolvedAt?: string | null
  createdAt: string
  teacher?: { id: string; fullName: string }
  resolvedBy?: { id: string; fullName: string } | null
  trimester?: { id: string; name: string }
  teacherAssignment?: {
    id: string
    subject?: { name: string }
    classroom?: { grade: string; section: string; level: string }
  } | null
}

export interface CreateExtensionRequestPayload {
  trimesterId: string
  teacherAssignmentId?: string
  reason: string
  requestedUntil?: string
}
