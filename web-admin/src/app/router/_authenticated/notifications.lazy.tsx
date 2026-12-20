import { createLazyFileRoute } from '@tanstack/react-router'
import { NotificationCenterPage } from '@/features/notifications'

export const Route = createLazyFileRoute('/_authenticated/notifications')({
  component: NotificationCenterPage,
})
