import { useQueryClient } from '@tanstack/react-query'
import { CheckCheck, FolderCheck, FolderMinus } from 'lucide-react'
import { toast } from 'sonner'
import { confirm, SwissBatchActionBar } from '@/shared/ui'
import { useBatchBusy, type BatchSelection } from '@/shared/hooks'
import { BatchSkip, plural, runBatch } from '@/shared/lib/batch'
import { setFoldersInBatch } from '@/features/enrollments/lib/batch-physical-folder'
import { DataUpdatesService } from '../api/data-updates.service'
import { diffSignature, requestName } from '../lib/reviewed-requests'
import type { DataUpdateRequest } from '../types/data-updates.types'

interface Props {
  selection: BatchSelection<DataUpdateRequest>
  /** Solicitudes cuyos cambios ya se vieron: id → huella de lo que se vio. */
  reviewed: ReadonlyMap<string, string>
  canApprove: boolean
  canMarkFolder: boolean
}

/** Acciones en lote de Actualizaciones RUDE. Solo se aprueba lo que ya se abrió y se leyó. */
export function DataUpdatesBatchBar({ selection, reviewed, canApprove, canMarkFolder }: Props) {
  const queryClient = useQueryClient()
  const [busy, during] = useBatchBusy()
  const selected = selection.selectedItems
  const ready = selected.filter((r) => reviewed.has(r.id))
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['data_updates_pending'] })

  const keepOnly = (processed: DataUpdateRequest[], failedIds: string[]) =>
    selection.deselect(processed.map((r) => r.id).filter((id) => !failedIds.includes(id)))

  const approve = async () => {
    if (!ready.length) {
      return void toast.info('Todavía no revisaste ninguna de las elegidas', {
        description: 'Ábrelas con «Revisar» para ver sus cambios; después podrás aprobarlas juntas.',
      })
    }
    const unread = selected.length - ready.length
    const ok = await confirm({
      title: `¿Aprobar ${plural(ready.length, 'solicitud revisada', 'solicitudes revisadas')}?`,
      consequences: [
        'Los cambios pasan a la ficha de cada estudiante. No se puede deshacer en lote.',
        'Si el tutor cambió algo después de tu revisión, esa solicitud no se aprueba.',
        ...(unread ? [`${unread} sin revisar ${unread === 1 ? 'queda pendiente' : 'quedan pendientes'}.`] : []),
      ],
      confirmLabel: 'Aprobar',
    })
    if (!ok) return
    await during(async () => {
      const { failed } = await runBatch({
        items: ready,
        nameOf: requestName,
        progress: 'Aprobando solicitudes',
        success: (n) => plural(n, 'solicitud aprobada', 'solicitudes aprobadas'),
        run: async (r) => {
          const diff = await DataUpdatesService.getDiff(r.id)
          if (!diff.canApprove) throw new BatchSkip(diff.blockedReason ?? 'ya no se puede aprobar')
          if (diffSignature(diff) !== reviewed.get(r.id)) throw new BatchSkip('cambió después de tu revisión; ábrela de nuevo')
          return DataUpdatesService.approve(r.id)
        },
        refresh: () => {
          void queryClient.invalidateQueries({ queryKey: ['enrollments'] })
          return refresh()
        },
      })
      keepOnly(ready, failed.map((f) => f.item.id))
    })
  }

  const allReceived = selected.length > 0 && selected.every((r) => r.hasPhysicalFolder)
  const markFolder = () =>
    during(async () => {
      const failed = await setFoldersInBatch(
        selected.map((r) => ({ enrollmentId: r.enrollmentId, name: requestName(r), received: !!r.hasPhysicalFolder })),
        !allReceived,
        refresh,
      )
      keepOnly(selected, selected.filter((r) => failed.includes(r.enrollmentId)).map((r) => r.id))
    })

  return (
    <SwissBatchActionBar
      selectedCount={selection.selectedCount}
      hiddenCount={selection.hiddenCount}
      entity={['solicitud', 'solicitudes']}
      onClear={selection.clearSelection}
      busy={busy}
      actions={[
        canApprove && { label: `Aprobar revisadas (${ready.length})`, icon: CheckCheck, variant: 'primary', onClick: () => void approve() },
        canMarkFolder && {
          label: allReceived ? 'Desmarcar folder' : 'Marcar folder recibido',
          icon: allReceived ? FolderMinus : FolderCheck,
          onClick: () => void markFolder(),
        },
      ]}
    />
  )
}
