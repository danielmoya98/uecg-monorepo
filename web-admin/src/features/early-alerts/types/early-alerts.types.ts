export type ReasonType = 'FAILING' | 'GRADE_DROP' | 'ABSENCES' | 'SERIOUS_FAULT'

/** Desde cuánto se alerta; un 0 apaga la regla. */
export interface AlertRules {
  failingSubjects: number
  gradeDrop: number
  absences: number
  seriousFaults: number
}

export interface AlertReason {
  type: ReasonType
  count: number
  text: string
  details: string[]
}

export interface FollowUp {
  id: string
  note: string
  createdAt: string
  author: string
}

export interface StudentAlert {
  enrollmentId: string
  studentId: string
  fullName: string
  classroom: { id: string; level: string; grade: string; section: string; shift: string }
  level: 'URGENT' | 'WATCH'
  reasons: AlertReason[]
  attended: boolean
  followUps: FollowUp[]
}

export interface EarlyAlertsResponse {
  rules: AlertRules
  /** Qué datos puede ver el rol: los motivos de lo demás no llegan. */
  sources: { grades: boolean; attendance: boolean; conduct: boolean }
  alerts: StudentAlert[]
}

/** Un estudiante en riesgo en una materia del docente. */
export interface SubjectRisk extends Pick<StudentAlert, 'enrollmentId' | 'fullName' | 'classroom' | 'level' | 'reasons'> {
  assignmentId: string
  subject: string
  /** Nota de los trimestres 1, 2 y 3; `null` si aún no tiene. */
  scores: (number | null)[]
}

export interface TeacherRiskResponse {
  rules: AlertRules
  students: SubjectRisk[]
}
