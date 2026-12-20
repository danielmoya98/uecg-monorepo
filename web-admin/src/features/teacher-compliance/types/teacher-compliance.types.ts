export interface ClassroomRef {
  id: string
  level: string
  grade: string
  section: string
}

/** Periodos seguidos de la misma materia: la asistencia se toma una vez. */
export interface MissedClass {
  date: string
  startTime: string
  endTime: string
  subject: string
  classroom: ClassroomRef
}

export interface PendingGrades {
  assignmentId: string
  subject: string
  classroom: ClassroomRef
  /** Estudiantes sin nota publicada; `drafts` ya la tienen en borrador. */
  missing: number
  drafts: number
  total: number
  overdue: boolean
  extendedUntil: string | null
}

export interface TeacherCompliance {
  teacherId: string
  fullName: string
  attendance: { expected: number; missed: MissedClass[]; todayExpected: number; todayMissed: number }
  grades: { expected: number; published: number; pending: PendingGrades[] }
}

export interface TeacherComplianceResponse {
  date: string
  /** Días que se revisan, contando hoy. */
  windowDays: number
  /** Por qué hoy no hay clases, o `null` si las hay. */
  noClassesToday: string | null
  trimester: { name: string; endDate: string; ended: boolean } | null
  teachers: TeacherCompliance[]
}
