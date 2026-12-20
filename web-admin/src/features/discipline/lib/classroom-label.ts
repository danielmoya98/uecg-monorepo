import { GRADE_DISPLAY_MAP } from '@/features/classrooms/types/classrooms.types';

const GRADES = ['PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO'];

/** Código corto del curso: «3A» (sin nivel: va siempre con su color o su grupo). */
export function classroomCode(c: { grade: string; section: string }): string {
  const n = GRADES.indexOf(c.grade.toUpperCase()) + 1;
  return `${n || c.grade.charAt(0)}${c.section}`;
}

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
