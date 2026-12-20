import type { Classroom } from '@/features/classrooms/types/classrooms.types'
import type { Subject } from '@/features/subjects/types/subjects.types'
import type { TeacherAssignment } from '../types/teacher-assignments.types'

export interface CourseProgress {
  /** Materias con docente. */
  assigned: number
  /** Materias del nivel del curso. */
  total: number
}

/** Materias con docente sobre las materias del nivel, por curso. */
export function courseProgress(
  classrooms: Pick<Classroom, 'id' | 'level'>[],
  assignments: Pick<TeacherAssignment, 'classroom' | 'subject'>[],
  subjects: Pick<Subject, 'level'>[],
): Map<string, CourseProgress> {
  const taught = new Map<string, Set<string>>()
  for (const a of assignments) {
    const set = taught.get(a.classroom.id) ?? new Set<string>()
    taught.set(a.classroom.id, set.add(a.subject.id))
  }
  const perLevel = new Map<string, number>()
  for (const s of subjects) perLevel.set(s.level, (perLevel.get(s.level) ?? 0) + 1)
  return new Map(
    classrooms.map((c) => {
      const assigned = taught.get(c.id)?.size ?? 0
      return [c.id, { assigned, total: Math.max(assigned, perLevel.get(c.level) ?? 0) }]
    }),
  )
}

/** Períodos por semana de cada asignación (una franja del horario = un período). */
export function countPeriods(slots: { teacherAssignmentId: string }[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const s of slots) out.set(s.teacherAssignmentId, (out.get(s.teacherAssignmentId) ?? 0) + 1)
  return out
}
