import { plural, runBatch } from '@/shared/lib/batch'
import { EnrollmentsService } from '../api/enrollments.service'

export interface FolderRow {
  enrollmentId: string
  name: string
  received: boolean
}

/**
 * Marca (o desmarca) el folder físico de varias inscripciones, con «Deshacer». Solo toca las
 * que cambian: deshacer no borra lo que ya estaba marcado antes. Devuelve los id que fallaron.
 */
export async function setFoldersInBatch(rows: FolderRow[], received: boolean, refresh: () => unknown): Promise<string[]> {
  const pending = rows.filter((r) => r.received !== received)
  const same = rows.length - pending.length
  const { failed } = await runBatch({
    items: pending,
    nameOf: (r) => r.name,
    progress: received ? 'Marcando folders recibidos' : 'Desmarcando folders',
    success: (n) => `${plural(n, 'folder físico', 'folders físicos')} ${received ? (n === 1 ? 'marcado' : 'marcados') : (n === 1 ? 'desmarcado' : 'desmarcados')}`,
    description: same ? `${same} ya ${same === 1 ? 'estaba' : 'estaban'} así.` : undefined,
    run: (r) => EnrollmentsService.setPhysicalFolder(r.enrollmentId, received),
    undo: (r) => EnrollmentsService.setPhysicalFolder(r.enrollmentId, !received),
    refresh,
  })
  return failed.map((f) => f.item.enrollmentId)
}
