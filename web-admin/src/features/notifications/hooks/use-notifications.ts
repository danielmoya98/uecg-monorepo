import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { NotificationsService } from '../api/notifications.service'
import type { NotificationsResponse, SystemNotification } from '../types/notifications.types'
import { SSE_RECONNECTED, useSocket } from '@/features/identity/providers/socket-provider'
import { playNotificationSound } from '@/shared/utils/sound'

export const NOTIFICATIONS_QUERY_KEY = ['notifications']

export function useNotifications() {
  const queryClient = useQueryClient()
  const socket = useSocket()

  const { data, isLoading, refetch } = useQuery<NotificationsResponse>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => NotificationsService.getAll(30),
    staleTime: 1000 * 60, // 1 minuto
  })

  // Sincronización en tiempo real con SSE
  useEffect(() => {
    if (!socket) return

    const handleNewNotification = (notification: SystemNotification) => {
      playNotificationSound()
      queryClient.setQueryData<NotificationsResponse>(
        NOTIFICATIONS_QUERY_KEY,
        (prev) => {
          if (!prev) {
            return {
              notifications: [notification],
              unreadCount: notification.read ? 0 : 1,
            }
          }

          // Prevenir duplicados si el evento llega más de una vez
          const exists = prev.notifications.some((n) => n.id === notification.id)
          if (exists) return prev

          return {
            notifications: [notification, ...prev.notifications],
            unreadCount: notification.read ? prev.unreadCount : prev.unreadCount + 1,
          }
        }
      )
    }

    // Tras un corte de la conexión en vivo, traer lo que llegó mientras tanto.
    const handleReconnected = () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
    }

    socket.on('notification-received', handleNewNotification)
    socket.on(SSE_RECONNECTED, handleReconnected)

    return () => {
      socket.off('notification-received', handleNewNotification)
      socket.off(SSE_RECONNECTED, handleReconnected)
    }
  }, [socket, queryClient])

  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => NotificationsService.markAsRead(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
      const previous = queryClient.getQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY)

      if (previous) {
        queryClient.setQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY, {
          notifications: previous.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
          unreadCount: Math.max(0, previous.unreadCount - 1),
        })
      }

      return { previous }
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
    },
  })

  const markAllAsReadMutation = useMutation({
    mutationFn: () => NotificationsService.markAllAsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
      const previous = queryClient.getQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY)

      if (previous) {
        queryClient.setQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY, {
          notifications: previous.notifications.map((n) => ({ ...n, read: true })),
          unreadCount: 0,
        })
      }

      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
    },
  })

  return {
    notifications: data?.notifications || [],
    unreadCount: data?.unreadCount || 0,
    isLoading,
    refetch,
    markAsRead: markAsReadMutation.mutate,
    markAllAsRead: markAllAsReadMutation.mutate,
    isMarkingAll: markAllAsReadMutation.isPending,
  }
}
