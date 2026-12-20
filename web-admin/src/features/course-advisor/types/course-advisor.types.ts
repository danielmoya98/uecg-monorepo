interface Course {
  id: string
  level: string
  grade: string
  section: string
  shift: string
}

export interface CourseStudent {
  enrollmentId: string
  studentId: string
  fullName: string
  average: number | null
  /** Materias cuya última nota es menor a 51. */
  failing: number
  absences: number
  lates: number
  faults: number
  alert: { level: 'URGENT' | 'WATCH'; attended: boolean; reasons: string[] } | null
}

export interface CourseOverview {
  classroom: Course
  /** Inicial se evalúa sin notas numéricas. */
  graded: boolean
  /** Trimestre del promedio. */
  trimester: number | null
  students: CourseStudent[]
}

export type DayStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'PARTIAL' | 'ESCAPE' | 'EXCUSED'

export interface CourseStudentDetail {
  enrollmentId: string
  studentId: string
  fullName: string
  classroom: Course
  graded: boolean
  subjects: { subject: string; teacher: string; scores: (number | null)[] }[]
  attendance: { totals: Record<DayStatus, number>; days: { day: string; status: DayStatus }[] }
  conduct: {
    id: string
    title: string
    description: string
    faultType: 'LEVE' | 'GRAVE' | 'MUY_GRAVE'
    incidentDate: string
    sanction: string | null
  }[]
  alert: {
    level: 'URGENT' | 'WATCH'
    attended: boolean
    reasons: { type: string; text: string; details: string[] }[]
  } | null
  notes: { id: string; note: string; createdAt: string; author: string }[]
}
