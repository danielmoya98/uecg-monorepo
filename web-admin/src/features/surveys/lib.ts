import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { LEVEL_LABELS, toLevel } from '@/shared/lib/level-colors'
import type { Survey, SurveyClassroom } from './types/surveys.types'

export const levelsOf = (classrooms: SurveyClassroom[]) => [...new Set(classrooms.map((c) => c.level))]

export const levelLabel = (level: string) => {
  const known = toLevel(level)
  return known ? LEVEL_LABELS[known] : level
}

/** «Todo el colegio», «Primaria» (si están todos sus cursos) o la lista de cursos. */
export function audienceLabel(survey: Pick<Survey, 'wholeSchool' | 'classroomIds'>, classrooms: SurveyClassroom[]): string {
  if (survey.wholeSchool) return 'Todo el colegio'
  const asked = new Set(survey.classroomIds)
  const parts = levelsOf(classrooms).flatMap((level) => {
    const own = classrooms.filter((c) => c.level === level)
    return own.length > 1 && own.every((c) => asked.has(c.id)) ? [levelLabel(level)] : own.filter((c) => asked.has(c.id)).map(classroomLabel)
  })
  return parts.join(', ') || 'Cursos eliminados'
}
