import { useQueryClient } from '@tanstack/react-query'
import { FolderCheck, FolderMinus } from 'lucide-react'
import { SwissBatchActionBar } from '@/shared/ui'
import { useBatchBusy, type BatchSelection } from '@/shared/hooks'
import { setFoldersInBatch } from '../lib/batch-physical-folder'
import type { EnrollmentRow } from '../types/enrollments.types'

/**
 * Bandeja de inscripciones: en lote solo se marca el folder. Aprobar sigue siendo una por una
 * porque exige revisar el RUDE de cada estudiante (DECISIONES_UX §1).
 */
export function EnrollmentsBatchBar({ selection }: { selection: BatchSelection<EnrollmentRow> }) {
  const queryClient = useQueryClient()
  const [busy, during] = useBatchBusy()
  const selected = selection.selectedItems
  const allReceived = selected.length > 0 && selected.every((e) => e.hasPhysicalFolder)

  const markFolder = () =>
    during(async () => {
      const failed = await setFoldersInBatch(
        selected.map((e) => ({ enrollmentId: e.id, name: e.studentName, received: !!e.hasPhysicalFolder })),
        !allReceived,
        () => queryClient.invalidateQueries({ queryKey: ['enrollments_pending'] }),
      )
      selection.deselect(selected.map((e) => e.id).filter((id) => !failed.includes(id)))
    })

  return (
    <SwissBatchActionBar
      selectedCount={selection.selectedCount}
      hiddenCount={selection.hiddenCount}
      entity={['solicitud', 'solicitudes']}
      onClear={selection.clearSelection}
      busy={busy}
      actions={[
        {
          label: allReceived ? 'Desmarcar folder' : 'Marcar folder recibido',
          icon: allReceived ? FolderMinus : FolderCheck,
          variant: 'primary',
          onClick: () => void markFolder(),
        },
      ]}
    />
  )
}
