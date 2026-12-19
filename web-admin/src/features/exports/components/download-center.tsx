import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { AlertTriangle, Download, Eye, FileArchive, FileText, RotateCcw, XCircle } from 'lucide-react'
import { Button, Spinner } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { downloadBlob, downloadFileFromApi } from '@/shared/utils/download'
import { usePdfPreview } from '@/shared/lib/pdf-preview'
import { isFinished, useDownloads, type DownloadJob } from '@/shared/lib/downloads'
import { useDownloadList } from '../hooks/use-download-list'

const clock = (at: number) =>
  new Date(at).toLocaleString('es-BO', {
    hour: '2-digit',
    minute: '2-digit',
    ...(new Date(at).toDateString() === new Date().toDateString() ? {} : { day: '2-digit', month: '2-digit' }),
  })

function statusText(job: DownloadJob): string {
  if (job.status === 'queued') return 'En cola…'
  if (job.status === 'running') {
    return job.percent === undefined ? 'Generando…' : `Generando ${job.percent}%${job.progressText ? ` · ${job.progressText}` : ''}`
  }
  const at = clock(job.finishedAt ?? job.startedAt)
  return job.status === 'error' ? `Falló · ${at}` : `Listo · ${at}`
}

function JobIcon({ job }: { job: DownloadJob }) {
  if (job.status === 'error') return <XCircle className="w-4 h-4 text-uecg-danger" aria-hidden="true" />
  if (!isFinished(job)) return <Spinner size="sm" label="" />
  const Icon = job.endpoint ? FileArchive : FileText
  return <Icon className="w-4 h-4 text-uecg-blue" aria-hidden="true" />
}

function JobRow({ job, onPreview }: { job: DownloadJob; onPreview: (job: DownloadJob) => void }) {
  const { blob, endpoint, fileName } = job
  const download = () => {
    if (!fileName) return
    if (blob) downloadBlob(blob, fileName)
    else if (endpoint) void downloadFileFromApi(endpoint, fileName)
  }

  return (
    <li className="flex items-start gap-3 px-4 py-3" data-testid="download-job">
      <span className="mt-0.5 shrink-0"><JobIcon job={job} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-uecg-text break-words leading-snug">{job.title}</p>
        {job.detail && <p className="text-caption text-uecg-gray break-words">{job.detail}</p>}
        <p className={cn('text-caption font-bold', job.status === 'error' ? 'text-uecg-danger' : 'text-uecg-gray')}>
          {statusText(job)}
        </p>

        {!isFinished(job) && (
          <div
            role="progressbar"
            aria-label={`Avance de ${job.title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={job.percent}
            className="mt-2 h-1.5 w-full overflow-hidden bg-uecg-surface"
          >
            <div
              className={cn('h-full bg-uecg-blue transition-[width] duration-300', job.percent === undefined && 'animate-pulse opacity-50')}
              style={{ width: `${job.percent ?? 100}%` }}
            />
          </div>
        )}

        {job.message && (
          <p className="mt-1 flex items-start gap-1.5 text-caption text-uecg-text break-words">
            {job.status === 'ready' && <AlertTriangle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-uecg-warning" aria-hidden="true" />}
            {job.message}
          </p>
        )}

        {job.status === 'ready' && (
          <div className="mt-2 flex flex-wrap gap-2">
            {blob && (
              <Button variant="secondary" size="sm" onClick={() => onPreview(job)}>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Ver
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={download}>
              <Download className="w-3.5 h-3.5" aria-hidden="true" /> Descargar
            </Button>
          </div>
        )}
        {job.status === 'error' && job.retry && (
          <Button variant="secondary" size="sm" className="mt-2" onClick={job.retry}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reintentar
          </Button>
        )}
      </div>
    </li>
  )
}

/** Centro de descargas de la barra superior (DECISIONES_UX §15.1). */
export function DownloadCenter() {
  const [open, setOpen] = useState(false)
  const { list, clearFinished } = useDownloadList()
  const unseen = useDownloads((s) => s.unseen)
  const markSeen = useDownloads((s) => s.markSeen)

  const active = list.filter((j) => !isFinished(j))
  const measured = active.filter((j) => j.percent !== undefined)
  const percent = measured.length ? Math.round(measured.reduce((sum, j) => sum + j.percent!, 0) / measured.length) : undefined
  const label = active.length ? `Descargas: ${active.length} en curso` : unseen && !open ? `Descargas: ${unseen} sin ver` : 'Descargas'

  const toggle = (next: boolean) => {
    setOpen(next)
    markSeen()
  }
  const preview = (job: DownloadJob) => {
    toggle(false)
    usePdfPreview.getState().open(job.blob!, job.fileName!, job.title)
  }

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          data-testid="download-center"
          className={cn(
            'relative h-9 w-9 items-center justify-center border cursor-pointer transition-colors shadow-sm',
            // En el celular la barra es angosta: aparece cuando hay algo que mostrar.
            list.length || open ? 'flex' : 'hidden sm:flex',
            open
              ? 'bg-uecg-info-soft border-uecg-blue text-uecg-blue'
              : 'bg-uecg-card border-uecg-line text-uecg-gray hover:border-uecg-line-strong hover:text-uecg-text',
          )}
        >
          <Download className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          {active.length > 0 && (
            <span className="absolute inset-x-0 bottom-0 h-1 bg-uecg-surface" aria-hidden="true">
              <span
                className={cn('block h-full bg-uecg-blue transition-[width] duration-300', percent === undefined && 'animate-pulse')}
                style={{ width: `${percent ?? 100}%` }}
              />
            </span>
          )}
          {unseen > 0 && !open && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center bg-uecg-blue px-1 text-micro font-black leading-none text-uecg-on-blue">
              {unseen > 9 ? '9+' : unseen}
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={10}
          collisionPadding={12}
          aria-label="Centro de descargas"
          className="z-[60] flex w-[min(22rem,calc(100vw-1.5rem))] max-h-[min(32rem,var(--radix-popover-content-available-height))] flex-col border border-uecg-line bg-uecg-card shadow-uecg outline-none animate-[uecg-fade-in_150ms_ease-out]"
        >
          <header className="flex items-center justify-between gap-2 border-b border-uecg-line px-4 py-3">
            <h2 className="text-caption font-black uppercase tracking-widest text-uecg-text">Descargas</h2>
            {list.some(isFinished) && (
              <button
                type="button"
                onClick={clearFinished}
                className="text-caption font-bold text-uecg-blue hover:underline cursor-pointer"
              >
                Limpiar lista
              </button>
            )}
          </header>
          {list.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Download className="mx-auto mb-2 w-7 h-7 text-uecg-gray" strokeWidth={1.5} aria-hidden="true" />
              <p className="text-sm font-bold text-uecg-text">Todavía no generaste archivos</p>
              <p className="mt-1 text-caption text-uecg-gray">
                Boletines, RUDE, carnets, horarios, sábanas y planillas de asistencia aparecerán aquí.
              </p>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-uecg-line overflow-y-auto custom-scrollbar">
              {list.map((job) => <JobRow key={job.id} job={job} onPreview={preview} />)}
            </ul>
          )}
          <p className="border-t border-uecg-line px-4 py-2 text-caption text-uecg-gray">
            Los PDF se quitan al recargar o cerrar sesión. Los ZIP se guardan 24 horas.
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
