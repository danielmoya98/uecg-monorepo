import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { SessionsService } from '../api/sessions.service'
import type { SessionFilters } from '../types/sessions.types'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'

const errorMessage = (error: unknown, fallback: string) => {
  const err = error as { response?: { data?: { message?: string | string[]; error?: { message?: string | string[] } } } }
  const raw = apiErrorMessage(err, fallback)
  return Array.isArray(raw) ? raw[0] : raw
}

export const useSessions = () => {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<SessionFilters>({})
  const debounced = useDebounce(search, 400)

  useResetOnChange([debounced, filters], () => setPage(1))

  const query = useQuery({
    queryKey: ['admin-sessions', page, debounced, filters],
    queryFn: () => SessionsService.list(page, debounced, filters),
    refetchInterval: 20000,
    placeholderData: (previous) => previous,
  })

  const onDone = (message: string) => () => {
    toast.success(message)
    queryClient.invalidateQueries({ queryKey: ['admin-sessions'] })
    queryClient.invalidateQueries({ queryKey: ['system-audit-logs'] })
  }

  const revokeMutation = useMutation({
    mutationFn: SessionsService.revoke,
    onSuccess: onDone('Sesión cerrada'),
    onError: (e) => toast.error(errorMessage(e, 'No se pudo cerrar la sesión')),
  })

  const revokeUserMutation = useMutation({
    mutationFn: SessionsService.revokeAllOfUser,
    onSuccess: onDone('Todas las sesiones del usuario fueron cerradas'),
    onError: (e) => toast.error(errorMessage(e, 'No se pudieron cerrar las sesiones')),
  })

  return { ...query, page, setPage, search, setSearch, filters, setFilters, revokeMutation, revokeUserMutation }
}
