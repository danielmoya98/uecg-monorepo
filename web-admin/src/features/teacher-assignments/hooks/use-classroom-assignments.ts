import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { TeacherAssignmentsService } from '../api/teacher-assignments.service'
import { TimetablesService } from '@/features/timetables/api/timetables.service'
import { countPeriods } from '../lib/workload'
import { SubjectsService } from '@/features/subjects/api/subjects.service'
import type { Classroom } from '@/features/classrooms/types/classrooms.types'
import type {
  CreateTeacherAssignmentPayload,
  CloneTeacherAssignmentsPayload,
} from '../types/teacher-assignments.types'

import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

export const useClassroomAssignments = (classroom: Classroom | null, canManage: boolean) => {
  const queryClient = useQueryClient()

  // El prefijo alcanza a la lista del curso y al avance de todos los cursos; el horario
  // cambia con el docente o al quitar una materia.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['assignments'] })
    void queryClient.invalidateQueries({ queryKey: ['schedule'] })
  }

  // 1. Consultar asignaciones actuales de este curso
  const {
    data: assignmentsData,
    isLoading: isLoadingAssignments,
    isFetching: isFetchingAssignments,
    isPlaceholderData: isStale,
  } = useQuery({
    queryKey: ['assignments', classroom?.id],
    queryFn: () => TeacherAssignmentsService.getAll({ classroomId: classroom?.id, limit: 50 }),
    enabled: !!classroom?.id,
    placeholderData: keepPreviousData,
    staleTime: 10 * 1000,
  })

  const assignments = assignmentsData?.data || []

  // 2. Consultar materias elegibles para este curso (filtradas por nivel)
  const { data: subjectsData, isLoading: isLoadingSubjects } = useQuery({
    queryKey: ['subjects_filtered', classroom?.level],
    queryFn: () => SubjectsService.getAll(1, 100, undefined, classroom?.level, true),
    enabled: !!classroom?.level && canManage,
    staleTime: 5 * 60 * 1000,
  })

  const subjects = subjectsData?.data || []

  // Períodos por semana de cada asignación, contados del horario del curso.
  const { data: slots } = useQuery({
    queryKey: ['schedule', classroom?.id],
    queryFn: () => TimetablesService.getClassroomSchedule(classroom!.id),
    enabled: !!classroom?.id,
    staleTime: 30 * 1000,
  })
  const periods = slots ? countPeriods(slots) : undefined

  // 3. Mutación para crear una nueva asignación
  const assignMutation = useMutation({
    mutationFn: (payload: CreateTeacherAssignmentPayload) =>
      TeacherAssignmentsService.create(payload),
    onSuccess: () => {
      toast.success('Materia asignada')
      refresh()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al asignar.')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // 4. Mutación para eliminar una asignación
  const deleteMutation = useMutation({
    mutationFn: (id: string) => TeacherAssignmentsService.delete(id),
    onSuccess: () => {
      toast.success('Asignación eliminada')
      refresh()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'No se pudo eliminar la asignación.')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // 5. Mutación para reasignar docente
  const updateMutation = useMutation({
    mutationFn: ({ id, teacherId }: { id: string; teacherId: string }) =>
      TeacherAssignmentsService.update(id, { teacherId }),
    onSuccess: () => {
      toast.success('Docente cambiado')
      refresh()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al reasignar el docente.')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // 6. Mutación para clonar una malla curricular
  const cloneMutation = useMutation({
    mutationFn: (payload: CloneTeacherAssignmentsPayload) =>
      TeacherAssignmentsService.clone(payload),
    onSuccess: (res) => {
      toast.success(`Asignaciones copiadas: ${res.clonedCount}`)
      refresh()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al clonar la carga horaria.')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  return {
    assignments,
    subjects,
    periods,
    isLoading: isLoadingAssignments || isLoadingSubjects,
    isFetchingAssignments,
    isStale,
    assignMutation,
    updateMutation,
    deleteMutation,
    cloneMutation,
  }
}
