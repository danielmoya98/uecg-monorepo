export type SchoolGrade =
  | 'PRIMERO'
  | 'SEGUNDO'
  | 'TERCERO'
  | 'CUARTO'
  | 'QUINTO'
  | 'SEXTO';

export const SCHOOL_GRADES: { value: SchoolGrade; label: string; shortLabel: string }[] = [
  { value: 'PRIMERO', label: '1° de Primaria / Secundaria (Primero)', shortLabel: '1°' },
  { value: 'SEGUNDO', label: '2° de Primaria / Secundaria (Segundo)', shortLabel: '2°' },
  { value: 'TERCERO', label: '3° de Primaria / Secundaria (Tercero)', shortLabel: '3°' },
  { value: 'CUARTO', label: '4° de Primaria / Secundaria (Cuarto)', shortLabel: '4°' },
  { value: 'QUINTO', label: '5° de Primaria / Secundaria (Quinto)', shortLabel: '5°' },
  { value: 'SEXTO', label: '6° de Primaria / Secundaria (Sexto)', shortLabel: '6°' },
];

export const GRADE_DISPLAY_MAP: Record<string, string> = {
  PRIMERO: 'Primero',
  SEGUNDO: 'Segundo',
  TERCERO: 'Tercero',
  CUARTO: 'Cuarto',
  QUINTO: 'Quinto',
  SEXTO: 'Sexto',
  // Backwards compatibility for existing rendered labels
  Primero: 'Primero',
  Segundo: 'Segundo',
  Tercero: 'Tercero',
  Cuarto: 'Cuarto',
  Quinto: 'Quinto',
  Sexto: 'Sexto',
};

export interface Classroom {
  id: string
  level: 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA'
  shift: 'MANANA' | 'TARDE' | 'NOCHE'
  grade: SchoolGrade | string
  section: string
  capacity: number
  advisor?: {
    id: string
    fullName: string
  } | null
  academicYear?: {
    id: string
    name: string
    status: string
  } | null
  baseRoom?: {
    id: string
    name: string
  } | null
}

export interface ClassroomPayload {
  academicYearId: string
  level: 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA'
  shift: 'MANANA' | 'TARDE' | 'NOCHE'
  grade: SchoolGrade | string
  section: string
  capacity: number
  advisorId?: string | null
  baseRoomId?: string | null
}

export interface BulkClassroomPayload {
  academicYearId: string
  level: 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA'
  shift: 'MANANA' | 'TARDE' | 'NOCHE'
  classrooms: {
    grade: SchoolGrade | string
    section: string
    capacity: number
    baseRoomId?: string | null
  }[]
}

export interface BulkClassroomResponse {
  createdCount: number
  message: string
}

