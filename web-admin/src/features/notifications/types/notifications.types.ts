export type SystemNotificationType =
  | 'INFO'
  | 'SUCCESS'
  | 'WARNING'
  | 'CRITICAL'
  | 'ACTION_REQUIRED'

export type NotificationCategory = 'ACADEMIC' | 'ATTENDANCE' | 'ENROLLMENT' | 'DISCIPLINE' | 'NOTICE' | 'SYSTEM'

/** Datos extra de la notificación (p. ej. archivo listo para descargar). */
export interface NotificationMetadata {
  downloadEndpoint?: string
  fileName?: string
  [key: string]: unknown
}

export interface SystemNotification {
  id: string
  userId: string
  type: SystemNotificationType
  category?: NotificationCategory
  title: string
  message: string
  link?: string | null
  read: boolean
  metadata?: NotificationMetadata | null
  createdAt: string
}

export interface NotificationCenterFilters {
  category?: string
  state?: string
  priority?: string
  search?: string
}

export interface NotificationCenterPage {
  items: SystemNotification[]
  nextCursor: string | null
  /** No leídas por categoría, sin contar los filtros. */
  unread: Partial<Record<NotificationCategory, number>>
}

export interface NotificationsResponse {
  notifications: SystemNotification[]
  unreadCount: number
}
