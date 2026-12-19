import type { SystemNotification } from '@/features/notifications'
import { LOT_TITLES, type DownloadJob, type ServerLot } from '@/shared/lib/downloads'

export const LOT_ENDPOINTS: Record<ServerLot, (fileName: string) => string> = {
  carnets: (f) => `/identity/export/zip/download/${f}`,
  timetables: (f) => `/timetables/export/zip/download/${f}`,
}

/** Lote terminado: el nombre del archivo lo identifica aunque se recargue la página. */
export const readyLotId = (fileName: string) => `zip-${fileName}`

/** El servidor borra los ZIP cuando pasan 24 horas. */
export const LOT_TTL_MS = 24 * 60 * 60 * 1000

/**
 * Lotes terminados según los avisos guardados en la API: así el centro los recupera
 * tras recargar o al entrar desde otra computadora, mientras el archivo exista.
 */
export function lotsFromNotifications(notifications: SystemNotification[], now = Date.now()): DownloadJob[] {
  return notifications.flatMap<DownloadJob>((n) => {
    const fileName = n.metadata?.fileName
    const endpoint = n.metadata?.downloadEndpoint
    if (!fileName || !endpoint) return []
    const lot = (Object.keys(LOT_ENDPOINTS) as ServerLot[]).find((k) => endpoint === LOT_ENDPOINTS[k](fileName))
    const at = new Date(n.createdAt).getTime()
    if (!lot || !(now - at < LOT_TTL_MS)) return []
    return [{
      id: readyLotId(fileName),
      title: LOT_TITLES[lot],
      status: 'ready',
      lot,
      fileName,
      endpoint,
      startedAt: at,
      finishedAt: at,
      message: n.type === 'WARNING' ? n.message : undefined,
    }]
  })
}
