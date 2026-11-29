import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { EnrollmentsService } from '@/features/enrollments/api/enrollments.service'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { GRADE_DISPLAY_MAP } from '@/features/classrooms/types/classrooms.types'

export interface StudentHit {
  enrollmentId: string
  studentId?: string
  name: string
  classroom: string
  rudeCode?: string
  status?: string
}

export interface ClassroomHit {
  id: string
  label: string
  shift?: string
}

const MIN_CHARS = 2

// La API devuelve { data, meta } (o directamente el arreglo, según el interceptor).
const listOf = (res: unknown): Record<string, unknown>[] => {
  const r = res as { data?: unknown } | unknown[] | null
  if (Array.isArray(r)) return r as Record<string, unknown>[]
  const d = (r as { data?: unknown })?.data
  if (Array.isArray(d)) return d as Record<string, unknown>[]
  const dd = (d as { data?: unknown })?.data
  return Array.isArray(dd) ? (dd as Record<string, unknown>[]) : []
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const cap = (v: string) => (v ? v.charAt(0) + v.slice(1).toLowerCase() : '')
/** «Tercero "A" · Secundaria» */
const courseLabel = (c: Record<string, unknown>) =>
  `${GRADE_DISPLAY_MAP[str(c.grade)] ?? cap(str(c.grade))} "${str(c.section)}" · ${cap(str(c.level))}`

/**
 * Búsqueda remota del Ctrl+K. Los estudiantes solo se consultan con permiso de lectura
 * general de inscripciones y estudiantes (Dirección / Secretaría): el CI completo encuentra
 * a un estudiante exacto, así que no se expone a otros roles.
 */
export function usePaletteSearch(query: string, opts: { open: boolean; students: boolean; classrooms: boolean }) {
  const debounced = useDebounce(query.trim(), 250)
  const active = opts.open && debounced.length >= MIN_CHARS

  const year = useQuery({
    queryKey: ['currentAcademicYear'],
    queryFn: AcademicYearsService.getCurrent,
    staleTime: 5 * 60 * 1000,
    enabled: opts.open && (opts.students || opts.classrooms),
  })
  const academicYearId = (year.data as { id?: string } | undefined)?.id

  const students = useQuery({
    queryKey: ['palette', 'students', debounced, academicYearId],
    enabled: active && opts.students && !!academicYearId,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    queryFn: async (): Promise<StudentHit[]> => {
      const res = await EnrollmentsService.getAll({ page: 1, limit: 6, search: debounced, academicYearId })
      return listOf(res).map((e) => {
        const s = (e.student ?? {}) as Record<string, unknown>
        const c = e.classroom as Record<string, unknown> | undefined
        return {
          enrollmentId: str(e.id),
          studentId: str(e.studentId) || str(s.id),
          name: [s.lastNamePaterno, s.lastNameMaterno, s.names].map(str).filter(Boolean).join(' '),
          classroom: c ? courseLabel(c) : 'Sin curso',
          rudeCode: str(s.rudeCode) || undefined,
          status: str(e.status) || undefined,
        }
      })
    },
  })

  const classrooms = useQuery({
    queryKey: ['palette', 'classrooms', debounced, academicYearId],
    enabled: active && opts.classrooms && !!academicYearId,
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    queryFn: async (): Promise<ClassroomHit[]> => {
      const res = await ClassroomsService.getAll(1, 5, debounced, academicYearId)
      return listOf(res).map((c) => ({
        id: str(c.id),
        label: courseLabel(c),
        shift: cap(str(c.shift)) || undefined,
      }))
    },
  })

  return {
    debounced,
    active,
    students: active && opts.students ? (students.data ?? []) : [],
    classrooms: active && opts.classrooms ? (classrooms.data ?? []) : [],
    loadingStudents: active && opts.students && (students.isFetching || (!academicYearId && year.isFetching)),
    loadingClassrooms: active && opts.classrooms && classrooms.isFetching,
    isStale: debounced !== query.trim(),
  }
}
