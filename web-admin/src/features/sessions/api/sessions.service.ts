import { api } from '@/shared/api/client'
import type { AdminSessionsResponse, SessionFilters } from '../types/sessions.types'

export const SessionsService = {
  list: async (page: number, search: string, filters: SessionFilters, sort?: string): Promise<AdminSessionsResponse> => {
    const params: Record<string, string | number> = { page, limit: 10 }
    if (search) params.search = search
    if (filters.deviceType) params.deviceType = filters.deviceType
    if (sort) params.sort = sort
    const response = await api.get('/admin/sessions', { params })
    return response.data as AdminSessionsResponse
  },

  revoke: async (id: string) => (await api.delete(`/admin/sessions/${id}`)).data,

  revokeAllOfUser: async (userId: string) => (await api.delete(`/admin/sessions/user/${userId}`)).data,
}
