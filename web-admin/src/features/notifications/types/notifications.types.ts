export type SystemNotificationType =
  | 'INFO'
  | 'SUCCESS'
  | 'WARNING'
  | 'CRITICAL'
  | 'ACTION_REQUIRED'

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
  title: string
  message: string
  link?: string | null
  read: boolean
  metadata?: NotificationMetadata | null
  createdAt: string
}

export interface NotificationsResponse {
  notifications: SystemNotification[]
  unreadCount: number
}
