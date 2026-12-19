import { useEffect, useMemo, useState } from 'react'
import { useNotifications } from '@/features/notifications'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { isFinished, useDownloads, type DownloadJob } from '@/shared/lib/downloads'
import { lotsFromNotifications } from '../lib/server-lots'

/** Lo generado en esta pestaña más los lotes que el servidor aún guarda; primero lo que está en marcha. */
export function useDownloadList() {
  const jobs = useDownloads((s) => s.jobs)
  const { notifications } = useNotifications()
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  const stored = useMemo(() => lotsFromNotifications(notifications), [notifications])

  // Si la conexión en vivo se cortó justo al terminar, el aviso guardado cierra el trabajo.
  useEffect(() => {
    for (const job of jobs) {
      if (!job.lot || isFinished(job)) continue
      if (!stored.some((s) => s.lot === job.lot && s.startedAt > job.startedAt)) continue
      useDownloads.getState().remove(job.id)
      const exports = useExportsStore.getState()
      if (job.lot === 'carnets') exports.setCarnetsExporting(false)
      else exports.setTimetablesExporting(false)
    }
  }, [jobs, stored])

  const list = useMemo<DownloadJob[]>(() => {
    const own = new Set(jobs.map((j) => j.id))
    const all = [...jobs, ...stored.filter((s) => !own.has(s.id))].filter((j) => !hidden.has(j.id))
    const time = (j: DownloadJob) => j.finishedAt ?? j.startedAt
    return all.sort((a, b) => Number(isFinished(a)) - Number(isFinished(b)) || time(b) - time(a))
  }, [jobs, stored, hidden])

  /** Quita los terminados de la lista (los ZIP siguen en el servidor y en la campana). */
  const clearFinished = () => {
    setHidden((prev) => new Set([...prev, ...list.filter((j) => isFinished(j) && j.endpoint).map((j) => j.id)]))
    useDownloads.getState().clearFinished()
  }

  return { list, clearFinished }
}
