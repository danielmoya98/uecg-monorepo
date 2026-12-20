import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useQuery } from '@tanstack/react-query'
import { InstitutionsService } from '@/features/institutions/api/institutions.service'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { UsersService } from '@/features/users/api/users.service'
import { SubjectsService } from '@/features/subjects/api/subjects.service'
import { TeacherAssignmentsService } from '../api/teacher-assignments.service'
import { courseProgress } from '../lib/workload'
import type { Classroom } from '@/features/classrooms/types/classrooms.types'
import type { User } from '@/features/users/types/users.types'

/** `seesAll`: el rol recibe la carga de todos los cursos; un docente solo recibe la suya. */
export const useAssignmentsData = (canManageAssignments: boolean, seesAll: boolean) => {
  // 1. Obtener gestión escolar activa actualmente
  const { data: currentYear, isLoading: isLoadingYear } = useWorkingYear()

  const activeYearId = currentYear?.id

  // 2. Obtener configuración de la institución educativa para saber si está en modo FIXED_BASE
  const { data: institution, isLoading: isLoadingInst } = useQuery({
    queryKey: ['currentInstitution'],
    queryFn: InstitutionsService.getCurrent,
    staleTime: 5 * 60 * 1000,
  })

  const isFixedBaseMode = institution?.schedulingMode === 'FIXED_BASE'

  // 3. Obtener lista de aulas (classrooms)
  const { data: classroomsResult, isLoading: isLoadingClassrooms } = useQuery({
    queryKey: ['classrooms_list', activeYearId],
    queryFn: () => ClassroomsService.getAll(1, 100, undefined, activeYearId),
    enabled: !!activeYearId,
    staleTime: 30 * 1000,
  })

  const classrooms: Classroom[] = (() => {
    if (!classroomsResult) return []
    if (Array.isArray(classroomsResult)) return classroomsResult
    if (classroomsResult && Array.isArray(classroomsResult.data)) return classroomsResult.data
    return []
  })()

  // 4. Obtener lista de docentes (users con rol DOCENTE)
  const { data: usersResult, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['teachers_list'],
    queryFn: () => UsersService.getAll(1, 100, ''),
    enabled: canManageAssignments,
    staleTime: 5 * 60 * 1000,
  })

  const teachers = (() => {
    const list = (() => {
      if (!usersResult) return []
      if (Array.isArray(usersResult)) return usersResult
      if (usersResult && Array.isArray(usersResult.data)) return usersResult.data
      return []
    })()
    return list.filter((u: User) => u.role === 'DOCENTE')
  })()

  // 5. Avance por curso: materias con docente sobre las materias de su nivel
  const { data: yearAssignments } = useQuery({
    queryKey: ['assignments', 'year', activeYearId],
    queryFn: () => TeacherAssignmentsService.getAll({ academicYearId: activeYearId, limit: 500 }),
    enabled: !!activeYearId && seesAll,
    staleTime: 30 * 1000,
  })
  const { data: allSubjects } = useQuery({
    queryKey: ['subjects_filtered', 'ACTIVE'],
    queryFn: () => SubjectsService.getAll(1, 200, undefined, undefined, true),
    enabled: seesAll,
    staleTime: 5 * 60 * 1000,
  })
  // Con más asignaciones que el máximo por consulta, el avance saldría incompleto: no se muestra.
  const complete = !!yearAssignments && (yearAssignments.meta?.total ?? 0) <= yearAssignments.data.length
  const progress =
    complete && allSubjects ? courseProgress(classrooms, yearAssignments.data, allSubjects.data) : undefined

  return {
    progress,
    currentYear,
    isFixedBaseMode,
    classrooms,
    teachers,
    isLoading: isLoadingYear || isLoadingInst || (!!activeYearId && isLoadingClassrooms) || (canManageAssignments && isLoadingUsers),
  }
}
