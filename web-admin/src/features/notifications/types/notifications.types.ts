export type SystemNotificationType =
  | 'INFO'
  | 'SUCCESS'
  | 'WARNING'
  | 'CRITICAL'
  | 'ACTION_REQUIRED'

export interface SystemNotification {
  id: string
  userId: string
  type: SystemNotificationType
  title: string
  message: string
  link?: string | null
  read: boolean
  metadata?: any
  createdAt: string
}

export interface NotificationsResponse {
  notifications: SystemNotification[]
  unreadCount: number
}
