import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileText, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { previewPdf } from '@/shared/lib/pdf-preview'
import { Button, Dialog, IconButton, confirm } from '@/shared/ui'
import { AttendanceService } from '../api/attendance.service'

/** Botones para ver y eliminar el certificado que adjuntó el tutor. Cada apertura queda en Auditoría. */
export function JustificationDocument({ id, student }: { id: string; student: string }) {
  const queryClient = useQueryClient()
  const [photo, setPhoto] = useState<string | null>(null)
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo)
  }, [photo])

  const openMutation = useMutation({
    mutationFn: () => AttendanceService.getJustificationDocument(id),
    onSuccess: (blob) => {
      if (blob.type === 'application/pdf') previewPdf(blob, 'Certificado.pdf', `Certificado · ${student}`)
      else setPhoto(URL.createObjectURL(blob))
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo abrir el certificado. Puede que ya se haya eliminado.')),
  })

  const removeMutation = useMutation({
    mutationFn: () => AttendanceService.removeJustificationDocument(id),
    onSuccess: () => {
      toast.success('Certificado eliminado.')
      void queryClient.invalidateQueries({ queryKey: ['attendance_pending_justifications'] })
      void queryClient.invalidateQueries({ queryKey: ['attendance_student_justifications'] })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo eliminar el certificado.')),
  })

  const remove = async () => {
    const ok = await confirm({
      title: '¿Eliminar el certificado?',
      consequences: [
        `El archivo de ${student} se borra y no se puede recuperar.`,
        'La justificación se conserva, con su motivo y su estado.',
      ],
      confirmLabel: 'Eliminar',
      tone: 'danger',
    })
    if (ok) removeMutation.mutate()
  }

  return (
    <div className="mt-2 flex items-center gap-1">
      <Button variant="secondary" size="sm" disabled={openMutation.isPending} onClick={() => openMutation.mutate()}>
        <FileText className="w-3.5 h-3.5" /> {openMutation.isPending ? 'Abriendo…' : 'Ver certificado'}
      </Button>
      <IconButton label="Eliminar el certificado" disabled={removeMutation.isPending} onClick={() => void remove()}>
        <Trash2 className="w-4 h-4" />
      </IconButton>

      <Dialog
        open={!!photo}
        onOpenChange={(open) => !open && setPhoto(null)}
        title="Certificado"
        description={student}
        className="max-w-4xl"
      >
        {photo && <img src={photo} alt={`Certificado de ${student}`} className="mx-auto max-h-[70vh] w-auto max-w-full" />}
      </Dialog>
    </div>
  )
}
