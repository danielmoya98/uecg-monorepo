export type WizardStepStatus = 'done' | 'todo' | 'blocked' | 'warning' | 'off' | 'soon'

export type WizardStepId =
  | 'grades'
  | 'requests'
  | 'students'
  | 'close-trimester'
  | 'averages'
  | 'december'
  | 'dictamen'
  | 'next-year'
  | 'continuity'
  | 'projection'
  | 'migration'
  | 'activate'

export interface WizardStep {
  id: WizardStepId
  title: string
  status: WizardStepStatus
  summary: string
  who: string
  blockers?: string[]
}

export interface WizardTrimester {
  id: string
  name: string
  label: string
  order: number
  isOpen: boolean
  startDate: string
  endDate: string
  expected: number
  complete: number
  drafts: number
  missing: number
}

export interface WizardPendingItem {
  assignmentId: string
  classroom: string
  subject: string
  trimesterId: string
  trimester: string
  /** Trimestre cerrado: hace falta una prórroga para cargar. */
  trimesterClosed: boolean
  missing: number
  drafts: number
  lateEnrollments: number
}

export interface WizardTeacher {
  teacherId: string
  name: string
  missing: number
  items: WizardPendingItem[]
}

export interface ClosureSettings {
  enableDecemberExam: boolean
}

export interface ClosureWizardStatus {
  academicYear: { id: string; year: number; status: string; startDate: string; endDate: string }
  today: string
  settings: ClosureSettings
  steps: WizardStep[]
  grades: { trimesters: WizardTrimester[]; teachers: WizardTeacher[] }
  requests: { gradeChangeRequests: number; extensionRequests: number; dataUpdates: number }
  irregularStudents: { enrollmentId: string; name: string; classroom: string; status: string }[]
  nextYear: { id: string; year: number; status: string; startDate: string; endDate: string; _count: { classrooms: number } } | null
  dictamen: {
    PROMOVIDO: number
    RETENIDO: number
    EGRESADO: number
    pending: number
    retained: { enrollmentId: string; name: string; classroom: string; classroomId: string; reason: string | null }[]
  }
  lastReminderAt: string | null
}

// ---- Continuidad, proyección y paso de curso ----

export type ContinuityStatus = 'CONTINUES' | 'LEAVES'
export type PromotionOutcome = 'PENDING' | 'PROMOVIDO' | 'RETENIDO' | 'EGRESADO'

export interface ContinuityStudent {
  enrollmentId: string
  name: string
  classroomId: string
  classroom: string
  level: string
  grade: string
  promotionStatus: PromotionOutcome
  continuity: ContinuityStatus
  reason: string | null
  movedToNextYear: boolean
}

export interface ContinuityList {
  academicYear: { id: string; year: number }
  nextYear: { id: string; year: number; status: string } | null
  confirmedAt: string | null
  leaves: number
  continues: number
  students: ContinuityStudent[]
}

export interface ProjectionCourse {
  key: string
  level: string
  grade: string
  shift: string
  label: string
  promoted: number
  retained: number
  pendingDictamen: number
  newEnrollments: number
  total: number
  capacityPerSection: number
  proposedSections: number
  existing: { id: string; section: string; capacity: number; enrolled: number }[]
  empty: boolean
  warnings: string[]
}

export interface Projection {
  academicYear: { id: string; year: number }
  nextYear: { id: string; year: number; status: string } | null
  provisional: boolean
  graduates: number
  leaving: number
  courses: ProjectionCourse[]
}

export interface RolloverPreview {
  nextYear: { id: string; year: number; status: string }
  continuityConfirmed: boolean
  moves: { sourceEnrollmentId: string; name: string; outcome: PromotionOutcome; from: string; toClassroomId: string; to: string; overCapacity: boolean }[]
  unassigned: { enrollmentId: string; name: string; from: string; reason: string }[]
  graduates: { enrollmentId: string; name: string; from: string }[]
  leaving: { enrollmentId: string; name: string; from: string; reason: string | null }[]
  pending: { enrollmentId: string; name: string; from: string }[]
  alreadyMoved: number
  destinations: { classroomId: string; label: string; before: number; incoming: number; capacity: number }[]
  overCapacity: string[]
}
