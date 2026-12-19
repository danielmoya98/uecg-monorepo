import { create } from 'zustand'
import { toast } from 'sonner'
import { apiErrorMessage, asApiError } from '@/shared/api/api-error'
import { logger } from '@/shared/utils/logger'
import { usePdfPreview } from './pdf-preview'

/**
 * Centro de descargas (DECISIONES_UX §15.1): todo lo que se exporta pasa por esta lista.
 * Los archivos viven solo en memoria: llevan datos personales y las computadoras del
 * colegio se comparten, así que se borran al recargar, al cerrar sesión o al cambiar de usuario.
 */
export type DownloadStatus = 'queued' | 'running' | 'ready' | 'error'

/** Lotes ZIP que arma el servidor: hay como máximo uno de cada tipo a la vez. */
export type ServerLot = 'carnets' | 'timetables'

export interface DownloadJob {
  id: string
  title: string
  detail?: string
  status: DownloadStatus
  /** 0 a 100; sin valor, el avance no se puede medir. */
  percent?: number
  progressText?: string
  startedAt: number
  /** Cuándo terminó (bien o mal). */
  finishedAt?: number
  fileName?: string
  /** PDF en memoria. */
  blob?: Blob
  /** ZIP guardado en el servidor. */
  endpoint?: string
  message?: string
  lot?: ServerLot
  retry?: () => void
}

/** Terminados que se conservan: los PDF ocupan memoria del navegador. */
export const MAX_FINISHED = 12

interface DownloadsState {
  jobs: DownloadJob[]
  /** Hay algo terminado que el usuario todavía no vio en el centro. */
  unseen: number
  /** Cambia al cerrar sesión: lo que estaba en marcha ya no se muestra a otra persona. */
  session: number
  upsert: (job: Partial<DownloadJob> & { id: string }) => void
  remove: (id: string) => void
  clearFinished: () => void
  markSeen: () => void
  reset: () => void
}

export const isFinished = (job: Pick<DownloadJob, 'status'>) => job.status === 'ready' || job.status === 'error'

export const useDownloads = create<DownloadsState>((set) => ({
  jobs: [],
  unseen: 0,
  session: 0,
  upsert: (patch) =>
    set((s) => {
      const prev = s.jobs.find((j) => j.id === patch.id)
      const next: DownloadJob = { title: 'Archivo', status: 'queued', startedAt: Date.now(), ...prev, ...patch }
      const justFinished = isFinished(next) && !(prev && isFinished(prev))
      if (justFinished) next.finishedAt = patch.finishedAt ?? Date.now()
      const jobs = prev ? s.jobs.map((j) => (j.id === next.id ? next : j)) : [next, ...s.jobs]
      let finished = 0
      return {
        jobs: jobs.filter((j) => !isFinished(j) || ++finished <= MAX_FINISHED),
        unseen: s.unseen + (justFinished ? 1 : 0),
      }
    }),
  remove: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
  clearFinished: () => set((s) => ({ jobs: s.jobs.filter((j) => !isFinished(j)), unseen: 0 })),
  markSeen: () => set({ unseen: 0 }),
  reset: () => set((s) => ({ jobs: [], unseen: 0, session: s.session + 1 })),
}))

/** Vacía el centro y cierra el visor (cierre de sesión o cambio de usuario). */
export function resetDownloads() {
  useDownloads.getState().reset()
  usePdfPreview.getState().close()
}

export const LOT_TITLES: Record<ServerLot, string> = {
  carnets: 'Carnets con QR',
  timetables: 'Horarios de todos los cursos',
}

/** Trabajo en marcha de un lote: un solo renglón por tipo. */
export const runningLotId = (lot: ServerLot) => `lot-${lot}`

/** Anota un lote recién pedido al servidor; el avance llega después por la conexión en vivo. */
export function queueLot(lot: ServerLot, retry: () => void) {
  useDownloads.getState().upsert({
    id: runningLotId(lot), lot, retry, title: LOT_TITLES[lot], status: 'queued', startedAt: Date.now(),
    percent: undefined, progressText: undefined, message: undefined, finishedAt: undefined,
  })
}

/** El servidor no aceptó el lote. */
export function failLot(lot: ServerLot, message: string) {
  useDownloads.getState().upsert({ id: runningLotId(lot), lot, title: LOT_TITLES[lot], status: 'error', message })
}

export interface PdfExport {
  /** Qué es: «Planilla de asistencia». También titula el visor, salvo `previewTitle`. */
  title: string
  detail?: string
  previewTitle?: string
  errorMessage: string
  /** `report(hechos, total)` mueve el porcentaje cuando el trabajo se puede contar. */
  run: (report: (done: number, total: number) => void) => Promise<{ blob: Blob; fileName: string }>
}

/** Si la API rechazó el pedido (fechas inválidas, sin permiso), repetirlo igual no lo arregla. */
function canRetry(error: unknown): boolean {
  const status = asApiError(error).response?.status
  return !status || status >= 500 || status === 408 || status === 429
}

let sequence = 0

/**
 * Genera un PDF dejando rastro en el centro de descargas: avance, Ver, Descargar y Reintentar.
 * Al terminar abre el visor solo si el usuario sigue en la misma pantalla y sin otro
 * documento abierto; si ya está en otra cosa, avisa sin interrumpirlo.
 */
export async function exportPdf(options: PdfExport, id = `pdf-${++sequence}`): Promise<boolean> {
  const { upsert, session } = useDownloads.getState()
  const { title, detail, errorMessage } = options
  const origin = window.location.pathname
  const toastId = `download-${id}`
  const retry = () => void exportPdf(options, id)
  const abandoned = () => useDownloads.getState().session !== session

  upsert({
    id, title, detail, retry, status: 'running', startedAt: Date.now(),
    percent: undefined, progressText: undefined, message: undefined, finishedAt: undefined,
  })
  toast.loading(`Generando: ${title}`, { id: toastId, description: detail ?? 'Puedes seguir trabajando.' })

  try {
    const { blob: raw, fileName } = await options.run((done, total) => {
      if (abandoned() || total <= 0) return
      upsert({ id, percent: Math.round((done / total) * 100), progressText: `${done} de ${total}` })
    })
    if (abandoned()) {
      toast.dismiss(toastId)
      return false
    }
    const blob = raw.type === 'application/pdf' ? raw : new Blob([raw], { type: 'application/pdf' })
    upsert({ id, status: 'ready', blob, fileName, percent: 100 })

    const preview = usePdfPreview.getState()
    const open = () => {
      usePdfPreview.getState().open(blob, fileName, options.previewTitle ?? title)
      useDownloads.getState().markSeen()
    }
    if (window.location.pathname === origin && !preview.file) {
      toast.dismiss(toastId)
      open()
    } else {
      toast.success(`Listo: ${title}`, {
        id: toastId,
        description: 'También queda en Descargas, en la barra superior.',
        action: { label: 'Ver', onClick: open },
      })
    }
    return true
  } catch (error) {
    if (abandoned()) {
      toast.dismiss(toastId)
      return false
    }
    logger.error(`No se pudo generar «${title}»:`, error)
    const message = apiErrorMessage(error, errorMessage)
    const again = canRetry(error) ? retry : undefined
    upsert({ id, status: 'error', message, retry: again })
    toast.error(message, {
      id: toastId,
      description: undefined,
      action: again && { label: 'Reintentar', onClick: again },
    })
    return false
  }
}
