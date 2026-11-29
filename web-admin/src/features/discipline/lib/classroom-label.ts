import { GRADE_DISPLAY_MAP } from '@/features/classrooms/types/classrooms.types';

/** «Tercero "A" Secundaria» */
export function classroomLabel(c?: {
  grade?: string;
  section?: string;
  level?: string;
  shift?: string;
} | null): string {
  if (!c) return 'Sin curso';
  const grade = GRADE_DISPLAY_MAP[c.grade ?? ''] ?? c.grade ?? '';
  const level = c.level ? c.level.charAt(0) + c.level.slice(1).toLowerCase() : '';
  return `${grade} "${c.section}" ${level}`.trim();
}
