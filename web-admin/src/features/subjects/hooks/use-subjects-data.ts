import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { patchRowOptimistically, toastWithUndo } from '@/shared/lib/optimistic'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { useSaveAndClose } from '@/shared/hooks/use-save-feedback'
import { SubjectsService } from '../api/subjects.service'
import { InstitutionsService } from '@/features/institutions/api/institutions.service'
import type { Subject, SubjectPayload } from '../types/subjects.types'
import type { ApiError } from '@/shared/api/api-error'
import { useTableSort } from '@/shared/hooks/use-table-sort'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'

/** `duplicate`: formulario de alta precargado con los datos de otra materia. */
export type DrawerMode = 'create' | 'edit' | 'duplicate' | 'delete'

export const useSubjectsData = () => {
  const queryClient = useQueryClient()

  // 1. Estados de Filtros y Paginación
  const [page, setPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearch = useDebounce(searchTerm, 500)
  const [selectedLevel, setSelectedLevel] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')
  const sort = useTableSort()
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  // 2. Estados del Cajón (Drawer)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('create')
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null)

  const closeDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedSubject(null)
  }
  // Tras guardar, el botón muestra «✓ Guardado» y el drawer se cierra solo.
  const { saved: subjectSaved, done: closeSoon } = useSaveAndClose(isDrawerOpen, closeDrawer)

  // Reiniciar paginación al cambiar filtros
  useResetOnChange([debouncedSearch, selectedLevel, selectedStatus, sort.value], () => setPage(1))

  // 3. Obtención de Datos de la Institución (para niveles permitidos)
  const { data: institution } = useQuery({
    queryKey: ['currentInstitution'],
    queryFn: InstitutionsService.getCurrent,
    staleTime: 5 * 60 * 1000,
  })

  const allowedLevels: string[] = institution?.levels || []

  const isActiveFilter = (() => {
    if (selectedStatus === 'active') return true
    if (selectedStatus === 'inactive') return false
    return undefined
  })()

  // 4. Obtención de Materias (React Query)
  const {
    data: result,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['subjects', page, debouncedSearch, selectedLevel, selectedStatus, sort.value],
    queryFn: () =>
      SubjectsService.getAll(
        page,
        10,
        debouncedSearch,
        selectedLevel || undefined,
        isActiveFilter,
        undefined,
        sort.value
      ),
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  })

  // Normalización defensiva de datos
  const displaySubjects: Subject[] = (() => {
    if (Array.isArray(result)) {
      return result
    } else if (result && Array.isArray(result.data)) {
      return result.data
    }
    return []
  })()

  const meta = (() => {
    if (result && result.meta) {
      return result.meta
    }
    return {
      total: displaySubjects.length,
      totalPages: Math.ceil(displaySubjects.length / 10) || 1,
      page: 1,
      limit: 10,
    }
  })()

  // 5. Mutaciones
  const createMutation = useMutation({
    mutationFn: (data: SubjectPayload) => SubjectsService.create(data),
    onSuccess: () => {
      toast.success('MATERIA CREADA EXITOSAMENTE')
      queryClient.invalidateQueries({ queryKey: ['subjects'] })
      closeSoon()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al crear la materia')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<SubjectPayload> }) =>
      SubjectsService.update(id, data),
    onSuccess: () => {
      toast.success('MATERIA ACTUALIZADA EXITOSAMENTE')
      queryClient.invalidateQueries({ queryKey: ['subjects'] })
      closeSoon()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al actualizar la materia')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // Optimista: la fila cambia al instante; si la API falla se revierte. El aviso ofrece «Deshacer».
  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive?: boolean; isUndo?: boolean }) =>
      SubjectsService.toggleStatus(id, isActive),
    onMutate: async ({ id, isActive }) => {
      const rollback =
        isActive === undefined ? undefined : await patchRowOptimistically(queryClient, ['subjects'], id, { isActive })
      return { rollback }
    },
    onSuccess: (updated, vars) => {
      const msg = updated.isActive ? 'MATERIA ACTIVADA EN EL CATÁLOGO' : 'MATERIA DESACTIVADA DEL CATÁLOGO'
      if (vars.isUndo) toast.success(msg)
      else toastWithUndo(msg, () => toggleStatusMutation.mutate({ id: vars.id, isActive: !updated.isActive, isUndo: true }))
    },
    onError: (error: ApiError, _vars, ctx) => {
      ctx?.rollback?.()
      const msg =
        apiErrorMessage(error, 'Error al cambiar estado de la materia')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['subjects'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => SubjectsService.delete(id),
    onSuccess: () => {
      toast.success('MATERIA ELIMINADA EXITOSAMENTE')
      queryClient.invalidateQueries({ queryKey: ['subjects'] })
      closeDrawer()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'No se pudo eliminar la materia')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // Handlers del Drawer
  const handleAction = (mode: DrawerMode, subject: Subject | null = null) => {
    setDrawerMode(mode)
    setSelectedSubject(subject)
    setIsDrawerOpen(true)
  }


  return {
    // Filtros y Paginación
    page,
    setPage,
    sort,
    searchTerm,
    setSearchTerm,
    selectedLevel,
    setSelectedLevel,
    selectedStatus,
    setSelectedStatus,
    viewMode,
    setViewMode,
    allowedLevels,

    // Drawer y Selección
    isDrawerOpen,
    subjectSaved,
    drawerMode,
    selectedSubject,
    handleAction,
    closeDrawer,

    // Datos
    subjects: displaySubjects,
    meta,
    isPending,
    isFetching,
    refetch,

    // Mutaciones
    createMutation,
    updateMutation,
    toggleStatusMutation,
    deleteMutation,
  }
}

