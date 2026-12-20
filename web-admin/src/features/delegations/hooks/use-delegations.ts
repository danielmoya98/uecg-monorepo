import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useDebounce } from '@/shared/hooks'
import { DelegationsService } from '../api/delegations.service'
import type { Delegation } from '../types/delegations.types'

const KEY = ['delegations'] as const

export function useDelegations(scope: 'current' | 'history') {
  const [search, setSearchText] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search.trim(), 400)
  const query = useQuery({
    queryKey: [...KEY, 'list', scope, page, q],
    queryFn: () => DelegationsService.list(scope, page, q),
    placeholderData: keepPreviousData,
  })
  return {
    ...query,
    search,
    setSearch: (text: string) => {
      setSearchText(text)
      setPage(1)
    },
    page,
    setPage,
  }
}

export const useDelegationTasks = (enabled: boolean) =>
  useQuery({ queryKey: [...KEY, 'tasks'], queryFn: DelegationsService.tasks, enabled, staleTime: 5 * 60_000 })

export function useCreateDelegation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: DelegationsService.create,
    onSuccess: (d) => {
      toast.success(`${d.user.fullName} ya tiene la tarea «${d.taskLabel}»`)
      return queryClient.invalidateQueries({ queryKey: KEY })
    },
  })
}

export function useRevokeDelegation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (d: Delegation) => DelegationsService.revoke(d.id),
    onSuccess: (_r, d) => toast.success(`${d.user.fullName} ya no tiene la tarea «${d.taskLabel}»`),
    onError: (error) => toast.error(apiErrorMessage(error, 'No se pudo quitar la tarea.')),
    // También si falló: quizá ya había terminado.
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
