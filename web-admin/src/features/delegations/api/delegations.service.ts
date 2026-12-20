import { api } from '@/shared/api/client'
import type { CreateDelegationPayload, Delegation, DelegationTask } from '../types/delegations.types'

export const DelegationsService = {
  tasks: async (): Promise<{ maxDays: number; tasks: DelegationTask[] }> => {
    const { data } = await api.get('/delegations/tasks')
    return data.data ?? data
  },

  list: async (
    scope: 'current' | 'history',
    page: number,
    search: string,
  ): Promise<{ data: Delegation[]; meta: { total: number; totalPages: number } }> => {
    const { data } = await api.get('/delegations', { params: { scope, page, limit: 10, ...(search && { search }) } })
    return data
  },

  create: async (payload: CreateDelegationPayload): Promise<Delegation> => {
    const { data } = await api.post('/delegations', payload)
    return data.data ?? data
  },

  revoke: async (id: string): Promise<void> => {
    await api.patch(`/delegations/${id}/revoke`)
  },
}
