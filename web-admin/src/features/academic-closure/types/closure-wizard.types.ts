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
    retained: { enrollmentId: string; name: string; classroom: string; reason: string | null }[]
  }
  lastReminderAt: string | null
}
