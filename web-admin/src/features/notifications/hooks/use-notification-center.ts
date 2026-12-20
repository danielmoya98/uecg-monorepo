import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { NotificationsService } from '../api/notifications.service'
import type { NotificationCenterFilters } from '../types/notifications.types'
import { CENTER_QUERY_KEY } from './use-notification-actions'

export function useNotificationCenter(filters: NotificationCenterFilters) {
  const query = useInfiniteQuery({
    queryKey: [...CENTER_QUERY_KEY, filters],
    queryFn: ({ pageParam }) => NotificationsService.center(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  })
  const pages = query.data?.pages ?? []
  return { ...query, items: pages.flatMap((p) => p.items), unread: pages[0]?.unread ?? {} }
}
