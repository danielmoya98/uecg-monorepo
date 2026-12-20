import { newUuid } from '@/shared/utils/uuid'
import { api } from '@/shared/api/client'
import type {
  User,
  CreateUserPayload,
  UpdateUserPayload,
  UsersResponse,
  StaffResponsibilities,
} from '../types/users.types'

export const UsersService = {
  getAll: async (
    page: number,
    limit: number,
    search: string,
    role?: string,
    status?: string,
    sort?: string
  ): Promise<UsersResponse> => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      search: search,
    })

    if (role && role !== 'Todos') {
      params.append('role', role)
    }
    if (status) params.append('status', status)
    if (sort) params.append('sort', sort)

    const response = await api.get(`/users?${params.toString()}`)
    if (response.data && response.data.meta !== undefined) {
      return response.data
    }
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getAssignableRoles: async (): Promise<{ value: string; label: string }[]> => {
    const response = await api.get('/users/assignable-roles')
    return Array.isArray(response.data) ? response.data : []
  },

  /** ¿El correo está libre? Si no, `suggestion` es el siguiente disponible. */
  checkEmail: async (email: string): Promise<{ available: boolean; suggestion: string | null }> => {
    const { data } = await api.post('/users/live-check', { email })
    return data.data ?? data
  },

  create: async (data: CreateUserPayload): Promise<User> => {
    const response = await api.post('/users', data, {
      headers: {
        'x-idempotency-key': newUuid(),
      },
    })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  update: async (id: string, data: UpdateUserPayload): Promise<User> => {
    const response = await api.patch(`/users/${id}`, data)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  delete: async (id: string): Promise<User> => {
    const response = await api.delete(`/users/${id}`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  /** Materias, asesorías y suplencias a cargo en gestiones abiertas, y si es director titular. */
  getResponsibilities: async (id: string): Promise<StaffResponsibilities> => {
    const response = await api.get(`/users/${id}/responsibilities`)
    return response.data
  },

  /** Pasa a otro docente todo lo que la persona tiene a cargo en gestiones abiertas. */
  handover: async (
    id: string,
    toUserId: string,
  ): Promise<{ assignments: number; advisorOf: number; substitutions: number }> => {
    const response = await api.post(`/users/${id}/handover`, { toUserId })
    return response.data
  },

  reactivate: async (id: string): Promise<User> => {
    const response = await api.patch(`/users/${id}/reactivate`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  resetPassword: async (
    id: string
  ): Promise<{ id: string; fullName: string; email: string; newPassword: string }> => {
    const response = await api.post(
      `/users/${id}/reset-password`,
      {},
      {
        headers: {
          'x-idempotency-key': newUuid(),
        },
      }
    )
    return response.data.data !== undefined ? response.data.data : response.data
  },
}
