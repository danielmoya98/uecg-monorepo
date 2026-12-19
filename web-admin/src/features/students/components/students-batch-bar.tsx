import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, FileText, FolderCheck, FolderMinus, Printer, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { confirm, SwissBatchActionBar } from '@/shared/ui'
import { useBatchBusy, type BatchSelection } from '@/shared/hooks'
import { capBatch, plural, runBatch } from '@/shared/lib/batch'
import { exportPdf, type PdfExport } from '@/shared/lib/downloads'
import { setFoldersInBatch } from '@/features/enrollments/lib/batch-physical-folder'
import { StudentsService } from '../api/students.service'
import { exportRudeBatch, RUDE_BATCH_MAX } from '../lib/export-rude-batch'
import { BULLETIN_BATCH_MAX, CARNET_BATCH_MAX, exportBulletinBatch, exportCarnetBatch } from '../lib/batch-pdfs'
import { WhatsappPendingDialog, type WhatsappTask } from './whatsapp-pending-dialog'
import type { StudentRow } from '../types/student-row'
import type { StudentCapabilities } from '../constants/capabilities'

interface Props {
  selection: BatchSelection<StudentRow>
  capabilities: StudentCapabilities
  /** Año de la gestión en la que se trabaja (sale en el carnet). */
  year?: number
}

const isActive = (s: StudentRow) => s.status !== 'RETIRADO' && s.status !== 'TRASLADO'
const students = (n: number) => plural(n, 'estudiante', 'estudiantes')
const leftOut = (n: number) =>
  n ? [`Quedan fuera ${plural(n, 'estudiante retirado o trasladado', 'estudiantes retirados o trasladados')}.`] : []

/** Acciones en lote de Población escolar: las mismas que cada fila, con los mismos permisos. */
export function StudentsBatchBar({ selection, capabilities, year }: Props) {
  const queryClient = useQueryClient()
  const [busy, during] = useBatchBusy()
  const [whatsapp, setWhatsapp] = useState<WhatsappTask[]>([])
  const selected = selection.selectedItems
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['students_population'] })

  const exportSelected = (options: Pick<PdfExport, 'title' | 'run'>) =>
    during(async () => {
      const ok = await exportPdf({ errorMessage: 'No se pudo generar el PDF. Intenta de nuevo.', ...options })
      if (ok) selection.clearSelection()
    })

  const exportRude = () => {
    const ids = capBatch(selected, RUDE_BATCH_MAX).map((s) => s.id)
    void exportSelected({ title: `Fichas RUDE · ${students(ids.length)}`, run: (report) => exportRudeBatch(ids, report) })
  }

  const exportBulletins = () => {
    const rows = capBatch(selected, BULLETIN_BATCH_MAX)
    void exportSelected({ title: `Boletines de notas · ${students(rows.length)}`, run: (report) => exportBulletinBatch(rows, report) })
  }

  const printCarnets = async () => {
    // Un carnet de un retirado no abre la puerta: no se emite.
    const enrolled = selected.filter(isActive)
    if (!enrolled.length) return void toast.info('Los elegidos están retirados o trasladados: no les corresponde carnet.')
    const rows = capBatch(enrolled, CARNET_BATCH_MAX)
    const ok = await confirm({
      title: `¿Preparar ${plural(rows.length, 'carnet', 'carnets')} para imprimir?`,
      consequences: [
        'Quien ya tiene carnet vigente se reimprime igual: el que lleva sigue sirviendo.',
        'A quien no tiene, se le activa uno ahora.',
        'Salen a tamaño real en hojas A4: imprime a doble cara por el lado largo, sin ajustar a la página.',
        ...leftOut(selected.length - enrolled.length),
      ],
      confirmLabel: 'Preparar carnets',
    })
    if (!ok) return
    void exportSelected({
      title: `Carnets con QR · ${students(rows.length)}`,
      run: (report) => exportCarnetBatch(rows, year ?? new Date().getFullYear(), report),
    })
  }

  const allDelivered = selected.length > 0 && selected.every((s) => s.hasPhysicalFolder)
  const markFolder = () =>
    during(async () => {
      const failed = await setFoldersInBatch(
        selected.map((s) => ({ enrollmentId: s.id, name: s.studentName, received: s.hasPhysicalFolder })),
        !allDelivered,
        refresh,
      )
      selection.deselect(selected.map((s) => s.id).filter((id) => !failed.includes(id)))
    })

  const notify = async () => {
    const rows = selected.filter(isActive)
    if (!rows.length) return void toast.info('Los elegidos están retirados o trasladados: no hay a quién avisar.')
    const ok = await confirm({
      title: `¿Avisar a los tutores de ${students(rows.length)}?`,
      consequences: [
        'Reciben en la app el enlace para actualizar los datos RUDE. No se puede deshacer.',
        'De quienes no tienen la app verás la lista para escribirles por WhatsApp, uno por uno.',
        ...leftOut(selected.length - rows.length),
      ],
      confirmLabel: 'Enviar avisos',
    })
    if (!ok) return
    await during(async () => {
      const { done, failed } = await runBatch({
        items: rows,
        nameOf: (s) => s.studentName,
        progress: 'Avisando a los tutores',
        success: (n) => plural(n, 'estudiante procesado', 'estudiantes procesados'),
        run: (s): Promise<{ pushSent?: boolean; whatsappLink?: string | null; isUnreachable?: boolean }> => StudentsService.notify(s.id),
        refresh,
      })
      setWhatsapp(
        done.flatMap(({ item, result }) =>
          !result?.pushSent && result?.whatsappLink ? [{ studentName: item.studentName, whatsappLink: result.whatsappLink }] : [],
        ),
      )
      const unreachable = done.filter((d) => d.result?.isUnreachable).map((d) => d.item.studentName)
      if (unreachable.length) {
        toast.warning(`${plural(unreachable.length, 'estudiante', 'estudiantes')} sin tutor con app ni teléfono`, {
          description: `${unreachable.slice(0, 3).join(', ')}${unreachable.length > 3 ? ` y ${unreachable.length - 3} más` : ''}. Registra su celular en la ficha.`,
          duration: 12000,
        })
      }
      const failedIds = failed.map((f) => f.item.id)
      selection.deselect(selected.map((s) => s.id).filter((id) => !failedIds.includes(id)))
    })
  }

  const { manage, identity, bulletin } = capabilities
  return (
    <>
      <SwissBatchActionBar
        selectedCount={selection.selectedCount}
        hiddenCount={selection.hiddenCount}
        entity={['estudiante', 'estudiantes']}
        onClear={selection.clearSelection}
        busy={busy}
        actions={[
          bulletin && { label: 'Boletines', icon: Printer, variant: 'primary', onClick: exportBulletins },
          manage && {
            label: allDelivered ? 'Desmarcar folder' : 'Marcar folder',
            icon: allDelivered ? FolderMinus : FolderCheck,
            onClick: () => void markFolder(),
          },
          manage && { label: 'Exportar RUDE', icon: FileText, onClick: exportRude },
          identity && { label: 'Carnets para imprimir', icon: QrCode, onClick: () => void printCarnets() },
          manage && { label: 'Avisar a tutores', icon: Bell, onClick: () => void notify() },
        ]}
      />
      {whatsapp.length > 0 && <WhatsappPendingDialog tasks={whatsapp} onClose={() => setWhatsapp([])} />}
    </>
  )
}
