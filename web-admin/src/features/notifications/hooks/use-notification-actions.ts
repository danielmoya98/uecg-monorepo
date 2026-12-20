import { useMutation, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { offerUndo } from '@/shared/lib/optimistic'
import { plural } from '@/shared/lib/batch'
import { NotificationsService } from '../api/notifications.service'
import type {
  NotificationCategory, NotificationCenterPage, NotificationsResponse, SystemNotification,
} from '../types/notifications.types'
import { NOTIFICATIONS_QUERY_KEY } from './use-notifications'

/** Cuelga de la clave de la campana: refrescar una refresca la otra. */
export const CENTER_QUERY_KEY = [...NOTIFICATIONS_QUERY_KEY, 'center'] as const

type Center = InfiniteData<NotificationCenterPage>

/** Cambia el estado al instante en la campana y en el centro. Devuelve cómo volver atrás. */
async function patchRead(qc: QueryClient, items: SystemNotification[], read: boolean) {
  await qc.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
  const before = qc.getQueriesData({ queryKey: NOTIFICATIONS_QUERY_KEY })
  const changed = items.filter((n) => n.read !== read)
  const ids = new Set(changed.map((n) => n.id))
  const sign = read ? -1 : 1
  const apply = (n: SystemNotification) => (ids.has(n.id) ? { ...n, read } : n)

  qc.setQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY, (old) =>
    old && {
      notifications: old.notifications.map(apply),
      unreadCount: Math.max(0, old.unreadCount + sign * changed.length),
    },
  )
  qc.setQueriesData<Center>({ queryKey: CENTER_QUERY_KEY }, (old) =>
    old && {
      ...old,
      pages: old.pages.map((page) => {
        const unread = { ...page.unread }
        for (const n of changed) if (n.category) unread[n.category] = Math.max(0, (unread[n.category] ?? 0) + sign)
        return { ...page, unread, items: page.items.map(apply) }
      }),
    },
  )
  return () => before.forEach(([key, data]) => qc.setQueryData(key, data))
}

export function useNotificationActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })

  const setRead = useMutation({
    mutationFn: ({ items, read }: { items: SystemNotification[]; read: boolean }) =>
      NotificationsService.setRead(items.map((n) => n.id), read),
    onMutate: ({ items, read }) => patchRead(queryClient, items, read),
    onError: (_e, _v, rollback) => {
      rollback?.()
      toast.error('No se pudo cambiar la notificación. Intenta de nuevo.')
    },
    onSettled: refresh,
  })

  const markAll = useMutation({
    mutationFn: (category?: NotificationCategory) => NotificationsService.markAllAsRead(category),
    onSuccess: ({ count, ids }) => {
      if (!count) return
      const message = plural(count, 'notificación marcada como leída', 'notificaciones marcadas como leídas')
      if (!ids?.length) toast.success(message)
      else offerUndo({ message, undo: () => NotificationsService.setRead(ids, false).then(refresh) })
    },
    onError: () => toast.error('No se pudieron marcar como leídas. Intenta de nuevo.'),
    onSettled: refresh,
  })

  return {
    setRead: (items: SystemNotification[], read: boolean) => {
      const pending = items.filter((n) => n.read !== read)
      if (pending.length) setRead.mutate({ items: pending, read })
    },
    markAll: (category?: NotificationCategory) => markAll.mutate(category),
    isMarkingAll: markAll.isPending,
  }
}
