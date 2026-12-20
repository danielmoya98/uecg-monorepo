import { api } from '@/shared/api/client'
import type {
  NotificationCategory, NotificationCenterFilters, NotificationCenterPage, NotificationsResponse, SystemNotification,
  SystemNotificationType,
} from '../types/notifications.types'

export const NotificationsService = {
  getAll: async (limit = 30): Promise<NotificationsResponse> => {
    const response = await api.get(`/notifications?limit=${limit}`)
    return response.data?.data !== undefined ? response.data.data : response.data
  },

  center: async (filters: NotificationCenterFilters, cursor?: string): Promise<NotificationCenterPage> => {
    const params = Object.fromEntries(Object.entries({ ...filters, cursor }).filter(([, v]) => v))
    const response = await api.get('/notifications/center', { params })
    return response.data?.data !== undefined ? response.data.data : response.data
  },

  setRead: async (ids: string[], read: boolean): Promise<{ count: number }> => {
    const response = await api.patch('/notifications/status', { ids, read })
    return response.data?.data !== undefined ? response.data.data : response.data
  },

  /** `ids`: las que cambiaron, para «Deshacer» (vacío si son demasiadas). */
  markAllAsRead: async (category?: NotificationCategory): Promise<{ count: number; ids?: string[] }> => {
    const response = await api.patch('/notifications/read-all', undefined, { params: { category } })
    return response.data?.data !== undefined ? response.data.data : response.data
  },

  sendTest: async (payload: {
    title: string
    message: string
    type?: SystemNotificationType
    link?: string
  }): Promise<SystemNotification> => {
    const response = await api.post('/notifications/test', payload)
    return response.data?.data !== undefined ? response.data.data : response.data
  },
}
