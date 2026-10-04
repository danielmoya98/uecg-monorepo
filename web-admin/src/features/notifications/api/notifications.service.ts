import { api } from '@/shared/api/client'
import type { NotificationsResponse, SystemNotification, SystemNotificationType } from '../types/notifications.types'

export const NotificationsService = {
  getAll: async (limit = 30): Promise<NotificationsResponse> => {
    const response = await api.get(`/notifications?limit=${limit}`)
    return response.data?.data !== undefined ? response.data.data : response.data
  },

  markAsRead: async (id: string): Promise<SystemNotification> => {
    const response = await api.patch(`/notifications/${id}/read`)
    return response.data?.data !== undefined ? response.data.data : response.data
  },

  markAllAsRead: async (): Promise<{ count: number }> => {
    const response = await api.patch('/notifications/read-all')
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
