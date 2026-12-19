import { useEffect } from 'react'
import { toast } from 'sonner'
import { useSocket } from '@/features/identity/providers/socket-provider'
import { useExportsStore, type ExportProgress } from '@/shared/store/use-exports-store'
import { LOT_TITLES, failLot, runningLotId, useDownloads, type ServerLot } from '@/shared/lib/downloads'
import { playNotificationSound } from '@/shared/utils/sound'
import { downloadFileFromApi } from '@/shared/utils/download'
import { LOT_ENDPOINTS, readyLotId } from '../lib/server-lots'

interface LotReady {
  fileName: string
  generated?: number
  skipped?: number
  skippedNames?: string[]
}

interface LotTexts {
  toastId: string
  progress: (percentage: number) => string
  progressDetail: (p: ExportProgress) => string
  failed: string
  failedDetail: string
  ready: string
  readyDetail: string
}

const TEXTS: Record<ServerLot, LotTexts> = {
  carnets: {
    toastId: 'carnets-mass-export',
    progress: (p) => `Generando Carnets QR: ${p}%`,
    progressDetail: (p) => `Procesando ${p.current} de ${p.total} estudiantes en segundo plano...`,
    failed: 'Error al generar carnets',
    failedDetail: 'No se pudo completar el lote de carnets.',
    ready: 'Lote de carnets listo',
    readyDetail: 'Es un ZIP para imprenta. Queda 24 horas en Descargas, en la barra superior.',
  },
  timetables: {
    toastId: 'timetables-mass-export',
    progress: (p) => `Compilando Horarios: ${p}%`,
    progressDetail: (p) => `Generando PDF para ${p.current} de ${p.total} cursos...`,
    failed: 'Error al generar horarios',
    failedDetail: 'No se pudo completar la matriz de horarios.',
    ready: 'Lote de horarios listo',
    readyDetail: 'Es un ZIP con un PDF por curso. Queda 24 horas en Descargas, en la barra superior.',
  },
}

const EVENTS: Record<ServerLot, { progress: string; failed: string; ready: string }> = {
  carnets: { progress: 'carnets-progress', failed: 'carnets-failed', ready: 'carnets-ready' },
  timetables: { progress: 'export-progress', failed: 'export-failed', ready: 'export-ready' },
}

/** Sigue los lotes que arma el servidor y los refleja en el centro de descargas y en un aviso. */
export function BackgroundExportsOrchestrator() {
  const socket = useSocket()
  const { setCarnetsExporting, setTimetablesExporting } = useExportsStore()

  useEffect(() => {
    if (!socket) return
    const setExporting = { carnets: setCarnetsExporting, timetables: setTimetablesExporting }

    const subscriptions = (Object.keys(EVENTS) as ServerLot[]).flatMap((lot) => {
      const texts = TEXTS[lot]

      const onProgress = (data: ExportProgress) => {
        const { current, total, percentage } = data
        setExporting[lot](true, { current, total, percentage })
        useDownloads.getState().upsert({
          id: runningLotId(lot),
          lot,
          title: LOT_TITLES[lot],
          status: 'running',
          percent: percentage,
          progressText: `${current} de ${total}`,
          message: undefined,
        })
        toast.loading(texts.progress(percentage), {
          id: texts.toastId,
          description: texts.progressDetail(data),
          duration: Infinity,
        })
      }

      const onFailed = (data: { message?: string }) => {
        setExporting[lot](false, null)
        const message = data.message || texts.failedDetail
        failLot(lot, message)
        toast.error(texts.failed, { id: texts.toastId, description: message, duration: 8000 })
      }

      const onReady = (data: LotReady) => {
        setExporting[lot](false, null)
        playNotificationSound()

        // Los carnets que fallaron no se omiten en silencio: se nombran y van listados en el ZIP.
        const skipped = data.skipped ?? 0
        const names = (data.skippedNames ?? []).slice(0, 3).join(', ')
        const omitted = `Se generaron ${data.generated ?? 0}. Faltan: ${names}${skipped > 3 ? '…' : ''}. La lista completa está en NO_GENERADOS.txt; genéralos uno por uno desde Estudiantes.`
        const endpoint = LOT_ENDPOINTS[lot](data.fileName)

        const downloads = useDownloads.getState()
        downloads.remove(runningLotId(lot))
        downloads.upsert({
          id: readyLotId(data.fileName),
          lot,
          title: LOT_TITLES[lot],
          status: 'ready',
          fileName: data.fileName,
          endpoint,
          message: skipped > 0 ? omitted : undefined,
        })

        // Nada se descarga solo (IDEAS §13): se ofrece aquí y en el centro de descargas.
        const notify = skipped > 0 ? toast.warning : toast.success
        notify(skipped > 0 ? `Lote generado con ${skipped} carnet(s) faltante(s)` : texts.ready, {
          id: texts.toastId,
          description: skipped > 0 ? omitted : texts.readyDetail,
          duration: 10000,
          action: { label: 'Descargar', onClick: () => void downloadFileFromApi(endpoint, data.fileName) },
        })
      }

      return [
        [EVENTS[lot].progress, onProgress],
        [EVENTS[lot].failed, onFailed],
        [EVENTS[lot].ready, onReady],
      ] as Array<[string, Parameters<typeof socket.on>[1]]>
    })

    subscriptions.forEach(([event, handler]) => socket.on(event, handler))
    return () => subscriptions.forEach(([event, handler]) => socket.off(event, handler))
  }, [socket, setCarnetsExporting, setTimetablesExporting])

  return null
}
