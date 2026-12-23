import type { ComparedCourse, GradeComparison, ScoreStats } from '../types/grade-comparison.types'

export const YEAR = 'year'

/** «66,1»: un decimal, con coma. */
export const score = (n: number) => n.toLocaleString('es-BO', { maximumFractionDigits: 1 })
export const students = (n: number) => `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`
export const fail = (n: number) => (n === 0 ? 'Nadie reprueba' : n === 1 ? '1 reprueba' : `${n} reprueban`)

const ORDINALS = ['', '1.er', '2.º', '3.er']
export const periodLabel = (period: string) =>
  period === YEAR ? 'Promedio anual' : `${ORDINALS[Number(period)] ?? `${period}.º`} trimestre`

export const gradeKey = (c: { level: string; grade: string }) => `${c.level}-${c.grade}`

/** Lo más reciente con notas: el año completo o, si no, el último trimestre publicado. */
export function latestPeriod({ trimesters, courses }: GradeComparison): string {
  const has = (p: string) => courses.some((c) => c.totals[p])
  if (has(YEAR)) return YEAR
  const orders = trimesters.map((t) => String(t.order))
  return [...orders].reverse().find(has) ?? orders[0] ?? YEAR
}

/** La materia con el promedio más bajo del curso. */
export function weakestSubject(course: ComparedCourse, period: string) {
  const graded = course.subjects.flatMap((s) => {
    const stats = s.stats[period]
    return stats ? [{ assignmentId: s.assignmentId, subject: s.subject, average: stats.average }] : []
  })
  return graded.length ? graded.reduce((low, s) => (s.average < low.average ? s : low)) : null
}

export interface ParallelRow {
  subjectId: string
  subject: string
  /** En el orden de los paralelos; vacío si ese curso no lleva la materia o no tiene notas. */
  cells: { assignmentId: string | null; stats: ScoreStats | null }[]
  /** Puntos entre el paralelo más alto y el más bajo; `null` si no hay dos para comparar. */
  gap: number | null
  lowest: number | null
}

/** Una fila por materia, con el promedio de cada paralelo del mismo grado. */
export function parallelRows(courses: ComparedCourse[], period: string): ParallelRow[] {
  const names = new Map(courses.flatMap((c) => c.subjects.map((s) => [s.subjectId, s.subject] as const)))
  return [...names].map(([subjectId, subject]) => {
    const cells = courses.map((c) => {
      const own = c.subjects.find((s) => s.subjectId === subjectId)
      return { assignmentId: own?.assignmentId ?? null, stats: own?.stats[period] ?? null }
    })
    const averages = cells.flatMap((c) => (c.stats ? [c.stats.average] : []))
    const gap = averages.length > 1 ? Math.round((Math.max(...averages) - Math.min(...averages)) * 10) / 10 : null
    return {
      subjectId,
      subject,
      cells,
      gap,
      lowest: gap ? cells.findIndex((c) => c.stats?.average === Math.min(...averages)) : null,
    }
  })
}
