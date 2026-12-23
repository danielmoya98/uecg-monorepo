import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useState, useEffect, useMemo } from 'react'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { leaveThen } from '@/shared/lib/unsaved-changes'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouteContext, useSearch } from '@tanstack/react-router'
import { toast } from 'sonner'

import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { TeacherAssignmentsService } from '@/features/teacher-assignments/api/teacher-assignments.service'
import { GradesService } from '../api/grades.service'
import type { GradeInput, BulkGradesPayload } from '../types/grades.types'
import type { GradingMode } from '@/features/academic-years/types/academic-years.types'
import { apiErrorMessage } from '@/shared/api/api-error'
import { canSeeObservations } from '@/features/student-observations'
import { useSaveFeedback } from '@/shared/hooks/use-save-feedback'


export const useGradesWorkspace = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // 1. Sincronía pura con el contexto del enrutador ABAC
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canManageGrades = can('read:all', 'Grade') || can('manage:all', 'all')
  const hasAccess = canManageGrades || can('update:own', 'Grade')

  useEffect(() => {
    if (!hasAccess) {
      toast.error('No tienes permisos para acceder a las Planillas de Calificación.')
      navigate({ to: '/dashboard', replace: true })
    }
  }, [hasAccess, navigate])

  // 2. Estado de Filtros
  // Un enlace («Estudiantes en riesgo») puede traer el curso y la materia ya elegidos.
  const linked = useSearch({ strict: false }) as { classroom?: string; assignment?: string }
  const [chosenTrimester, setSelectedTrimester] = useState<string>('')
  const [selectedClassroom, setSelectedClassroom] = useState<string>(linked.classroom ?? '')
  const [selectedAssignment, setSelectedAssignment] = useState<string>(linked.assignment ?? '')

  // 3. Diccionario de Notas Locales
  const [gradesDict, setGradesDict] = useState<Record<string, GradeInput>>({})

  // 4. Consultas a la API
  const { data: currentYear } = useWorkingYear()
  const selectedTrimester =
    chosenTrimester || (linked.assignment && currentYear?.trimesters?.find((t) => t.isOpen)?.id) || ''

  const { data: pendingRequests = [] } = useQuery({
    queryKey: ['pending-grade-change-requests'],
    queryFn: GradesService.getPendingRequests,
    refetchInterval: 30000,
    enabled: canManageGrades,
  })

  const { data: classroomsData } = useQuery({
    queryKey: ['classrooms', currentYear?.id],
    queryFn: () => ClassroomsService.getAll(1, 100, '', currentYear?.id),
    enabled: !!currentYear?.id,
  })

  const { data: assignmentsData } = useQuery({
    queryKey: ['assignments', selectedClassroom],
    queryFn: () => TeacherAssignmentsService.getAll({ classroomId: selectedClassroom }),
    enabled: !!selectedClassroom,
  })

  const { data: studentsGrades, isLoading: isGradesLoading } = useQuery({
    queryKey: ['grades', selectedAssignment, selectedTrimester],
    queryFn: () => GradesService.getGradesByAssignment(selectedAssignment, selectedTrimester),
    enabled: !!selectedAssignment && !!selectedTrimester,
  })

  // 5. Sincronización del Diccionario Local
  // Lo que dice el servidor: base para saber si hay notas sin guardar.
  const savedDict = useMemo(() => {
    const dict: Record<string, GradeInput> = {}
    studentsGrades?.forEach((s) => {
      dict[s.enrollmentId] = {
        ser: s.grade?.scoreSer?.toString() ?? '',
        saber: s.grade?.scoreSaber?.toString() ?? '',
        hacer: s.grade?.scoreHacer?.toString() ?? '',
        auto: s.grade?.scoreAuto?.toString() ?? '',
        recovery: s.grade?.recoveryScore?.toString() ?? '',
      }
    })
    return dict
  }, [studentsGrades])

  useEffect(() => {
    if (studentsGrades) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGradesDict(savedDict)
    }
  }, [studentsGrades, savedDict])

  const handleScoreChange = (enrollmentId: string, field: keyof GradeInput, value: string) => {
    setGradesDict((prev) => ({
      ...prev,
      [enrollmentId]: { ...prev[enrollmentId], [field]: value },
    }))
  }

  // 6. Mutación de Guardado Masivo
  // «Guardando…» → «✓ Guardado» (1,5 s) en el botón; la planilla queda abierta.
  const saveFeedback = useSaveFeedback()
  const bulkSaveMutation = useMutation({
    mutationFn: (payload: BulkGradesPayload) => GradesService.updateBulkGrades(payload),
    onSuccess: (res) => {
      toast.success('¡Planilla Guardada Exitosamente!', { description: res.message })
      queryClient.invalidateQueries({
        queryKey: ['grades', selectedAssignment, selectedTrimester],
      })
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(apiErrorMessage(err, 'Error al guardar la planilla.'))
    },
  })

  // Modo de calificación de la gestión vigente (fijado al crearla).
  const gradingMode: GradingMode = currentYear?.gradingMode ?? 'DIRECT_SHEET'
  const isNotebookMode = gradingMode === 'PEDAGOGICAL_NOTEBOOK'

  /** Guarda la planilla; resuelve `true` si quedó guardada. */
  const handleBulkSave = (): Promise<boolean> => {
    const withGrade = new Set((studentsGrades ?? []).filter((s) => s.grade).map((s) => s.enrollmentId))
    const payloadGrades = Object.entries(gradesDict)
      // En el cuaderno pedagógico la planilla se calcula sola: solo viajan reforzamiento y
      // publicación, y únicamente de quienes ya tienen nota calculada.
      .filter(([enrollmentId]) => !isNotebookMode || withGrade.has(enrollmentId))
      .map(([enrollmentId, scores]) => ({
        enrollmentId,
        ...(isNotebookMode
          ? {}
          : {
              scoreSer: scores.ser === '' ? null : Number(scores.ser),
              scoreSaber: scores.saber === '' ? null : Number(scores.saber),
              scoreHacer: scores.hacer === '' ? null : Number(scores.hacer),
              scoreAuto: scores.auto === '' ? null : Number(scores.auto),
            }),
        recoveryScore: scores.recovery === '' ? null : Number(scores.recovery),
        status: 'PUBLISHED',
      }))
    if (payloadGrades.length === 0) {
      toast.info('Aún no hay notas calculadas desde el cuaderno pedagógico.')
      return Promise.resolve(false)
    }

    return saveFeedback
      .track(
        bulkSaveMutation
          .mutateAsync({
            teacherAssignmentId: selectedAssignment,
            trimesterId: selectedTrimester,
            grades: payloadGrades,
          })
          .then(() => true),
      )
      .then((ok) => ok === true)
  }

  // 7. Preparación de Opciones para UI
  const formatTrimesterName = (name: string) =>
    name
      .replace('_', ' ')
      .replace('PRIMER', '1ER')
      .replace('SEGUNDO', '2DO')
      .replace('TERCER', '3ER')

  const trimestersOptions = (currentYear?.trimesters || []).map((t) => ({
    value: t.id,
    label: `${formatTrimesterName(t.name)} ${t.isOpen ? '🟢 (ABIERTO)' : '🔴 (CERRADO)'}`,
  }))

  const isCurrentTrimesterOpen =
    currentYear?.trimesters?.find((t) => t.id === selectedTrimester)?.isOpen ?? false

  // 6. Consulta de Prórroga Activa para el docente en trimestre cerrado
  const { data: extensionCheck } = useQuery({
    queryKey: ['active-extension-check', selectedAssignment, selectedTrimester],
    queryFn: () =>
      GradesService.checkActiveExtension({
        teacherAssignmentId: selectedAssignment,
        trimesterId: selectedTrimester,
      }),
    enabled: !!selectedAssignment && !!selectedTrimester && !isCurrentTrimesterOpen,
  })

  const hasActiveExtension = extensionCheck?.hasActiveExtension ?? false
  const activeExtension = extensionCheck?.extension
  const canEdit = isCurrentTrimesterOpen || hasActiveExtension

  // Aviso de cambios sin guardar (DECISIONES_UX §12): al salir de la página y al cambiar
  // de curso, materia o trimestre, que también descartan lo escrito.
  const isDirty = !!studentsGrades && JSON.stringify(gradesDict) !== JSON.stringify(savedDict)
  useUnsavedChanges(isDirty, { label: 'la planilla de notas', save: canEdit ? handleBulkSave : undefined })
  const guarded =
    <T,>(set: (v: T) => void) =>
    (v: T) =>
      leaveThen(() => set(v))

  const classroomsOptions = (classroomsData?.data || []).map((c) => ({
    value: c.id,
    label: `${c.grade} "${c.section}" - ${c.level}`,
  }))

  const assignmentsOptions = (assignmentsData?.data || []).map((a) => ({
    value: a.id,
    label: `${a.subject.name} - Prof. ${a.teacher.fullName.split(' ')[0]}`,
  }))

  return {
    gradingMode,
    isNotebookMode,
    hasAccess,
    canManageGrades,
    seesObservations: canSeeObservations(can),
    selectedTrimester,
    setSelectedTrimester: guarded(setSelectedTrimester),
    selectedClassroom,
    setSelectedClassroom: guarded(setSelectedClassroom),
    selectedAssignment,
    setSelectedAssignment: guarded(setSelectedAssignment),
    trimestersOptions,
    classroomsOptions,
    assignmentsOptions,
    isCurrentTrimesterOpen,
    hasActiveExtension,
    activeExtension,
    canEdit,
    studentsGrades,
    isGradesLoading,
    gradesDict,
    handleScoreChange,
    pendingRequests,
    handleBulkSave,
    isSaving: bulkSaveMutation.isPending,
    isSaved: saveFeedback.saved,
  }
}

