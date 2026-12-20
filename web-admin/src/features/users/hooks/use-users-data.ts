import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { patchRowOptimistically, toastWithUndo } from '@/shared/lib/optimistic'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import { UsersService } from '../api/users.service'
import type { User, CreateUserPayload, UpdateUserPayload } from '../types/users.types'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

export type DrawerMode = 'create' | 'edit' | 'delete' | 'reset' | 'reactivate'

/** Filtros de Usuarios (viven en la URL). */
const USER_FILTERS = { tab: 'accounts', role: 'Todos', status: '' }
const STICKY_TAB = ['tab'] as const

export const useUsersData = () => {
  const queryClient = useQueryClient()

  // 1. Estados de Filtros y Paginación
  const list = useUrlFilters(USER_FILTERS, STICKY_TAB)
  const { page, q, values: filters } = list
  const sort = list.sort.value
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  // 2. Estados del Cajón (Drawer)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('create')
  const [selectedUser, setSelectedUser] = useState<User | null>(null)

  // 3. Obtención de Datos (React Query)
  const {
    data: result,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['users', page, q, filters.role, filters.status, sort],
    queryFn: () =>
      UsersService.getAll(
        page,
        10,
        q,
        filters.role !== 'Todos' ? filters.role : undefined,
        filters.status,
        sort
      ),
    enabled: filters.tab !== 'delegations',
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  })

  // Normalización defensiva de datos ante cualquier estructura de respuesta
  const displayUsers = (() => {
    let list: User[] = []
    if (Array.isArray(result)) {
      list = result
    } else if (result && Array.isArray(result.data)) {
      list = result.data
    }

    return list.map((u: User) => ({
      id: u.id,
      name: u.fullName,
      email: u.email,
      role: u.role,
      status: u.status === 'ACTIVE' ? ('Activo' as const) : ('Inactivo' as const),
    }))
  })()

  const meta = (() => {
    if (result && result.meta) {
      return result.meta
    }
    return {
      total: displayUsers.length,
      totalPages: Math.ceil(displayUsers.length / 10) || 1,
    }
  })()

  // 4. Mutaciones
  const createMutation = useMutation({
    mutationFn: (data: CreateUserPayload) => UsersService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al crear el usuario')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateUserPayload }) =>
      UsersService.update(id, data),
    onSuccess: () => {
      toast.success('PERFIL ACTUALIZADO EXITOSAMENTE')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      // El drawer se cierra solo tras mostrar «✓ Guardado» (user-drawer, useSaveAndClose).
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al actualizar perfil')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // Desactivar ⇄ reactivar: optimistas y reversibles desde el aviso («Deshacer» llama a la inversa).
  // La función de deshacer se pasa por variables para no depender del orden de declaración.
  type StatusVars = { id: string; undo?: (id: string) => void }

  const deleteMutation = useMutation({
    mutationFn: ({ id }: StatusVars) => UsersService.delete(id),
    onMutate: async ({ id }) => ({ rollback: await patchRowOptimistically(queryClient, ['users'], id, { status: 'INACTIVE' }) }),
    onSuccess: (_d, { id, undo }) => {
      if (undo) toastWithUndo('USUARIO DESACTIVADO', () => undo(id), 'Ya no puede iniciar sesión')
      else toast.success('USUARIO DESACTIVADO')
      closeDrawer()
    },
    onError: (error: ApiError, _v, ctx) => {
      ctx?.rollback()
      const msg = apiErrorMessage(error, 'Error al desactivar usuario')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const reactivateMutation = useMutation({
    mutationFn: ({ id }: StatusVars) => UsersService.reactivate(id),
    onMutate: async ({ id }) => ({ rollback: await patchRowOptimistically(queryClient, ['users'], id, { status: 'ACTIVE' }) }),
    onSuccess: (_d, { id, undo }) => {
      if (undo) toastWithUndo('USUARIO REACTIVADO', () => undo(id))
      else toast.success('USUARIO REACTIVADO')
      closeDrawer()
    },
    onError: (error: ApiError, _v, ctx) => {
      ctx?.rollback()
      const msg = apiErrorMessage(error, 'Error al reactivar usuario')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  /** Acciones de estado con «Deshacer» (la inversa de cada una, sin volver a ofrecer deshacer). */
  const deactivateUser = (id: string, opts?: { onSuccess?: () => void }) =>
    deleteMutation.mutate({ id, undo: (uid) => reactivateMutation.mutate({ id: uid }) }, opts)
  const reactivateUser = (id: string, opts?: { onSuccess?: () => void }) =>
    reactivateMutation.mutate({ id, undo: (uid) => deleteMutation.mutate({ id: uid }) }, opts)

  const resetPasswordMutation = useMutation({
    mutationFn: (id: string) => UsersService.resetPassword(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al restaurar clave')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  // Handlers para el Drawer
  const handleAction = (mode: DrawerMode, user: { id: string } | null = null) => {
    setDrawerMode(mode)
    if (user) {
      const list: User[] = Array.isArray(result) ? result : result?.data || []
      const originalUser = list.find((u) => u.id === user.id) || null
      setSelectedUser(originalUser)
    } else {
      setSelectedUser(null)
    }
    setIsDrawerOpen(true)
  }

  const closeDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedUser(null)
  }

  return {
    // Paginación y Filtros
    list,
    viewMode,
    setViewMode,

    // Drawer y Selección
    isDrawerOpen,
    drawerMode,
    selectedUser,
    handleAction,
    closeDrawer,

    // Datos
    displayUsers,
    meta,
    isPending,
    isFetching,
    refetch,

    // Mutaciones
    createMutation,
    updateMutation,
    deleteMutation,
    reactivateMutation,
    deactivateUser,
    reactivateUser,
    resetPasswordMutation,
  }
}
