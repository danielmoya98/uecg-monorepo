export interface ScoreStats {
  count: number
  average: number
  min: number
  max: number
  /** La mitad central del curso está entre estas dos notas. */
  middle: [number, number]
  failing: number
  /** Estudiantes por valoración: ED, DA, DO, DP. */
  bands: number[]
}

export interface ComparedSubject {
  assignmentId: string
  subjectId: string
  subject: string
  teacher: string
  /** Por periodo: «1», «2», «3» o «year». Vacío si no hay notas publicadas. */
  stats: Record<string, ScoreStats | null>
}

export interface ComparedCourse {
  id: string
  level: string
  grade: string
  section: string
  shift: string
  students: number
  totals: Record<string, { average: number; graded: number; failing: number } | null>
  subjects: ComparedSubject[]
}

export interface GradeComparison {
  year: number
  passingScore: number
  trimesters: { name: string; order: number }[]
  courses: ComparedCourse[]
}
