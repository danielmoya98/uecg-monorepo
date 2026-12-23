import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { FileText, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { previewPdf } from '@/shared/lib/pdf-preview'
import { Button } from './button'
import { confirm } from './confirm-dialog'
import { Dialog } from './dialog'
import { IconButton } from './icon-button'

interface Props {
  /** Cómo se llama el documento, en minúscula: «certificado». */
  noun: string
  student: string
  load: () => Promise<Blob>
  /** Sin esto, solo se puede ver. */
  remove?: () => Promise<unknown>
  onRemoved?: () => void
  /** Qué se conserva al eliminarlo: «La citación se conserva.» */
  keeps?: string
}

/** Botones para ver y eliminar un documento privado. Cada apertura queda en Auditoría. */
export function DocumentButtons({ noun, student, load, remove, onRemoved, keeps }: Props) {
  const title = noun.charAt(0).toUpperCase() + noun.slice(1)
  const [photo, setPhoto] = useState<string | null>(null)
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo)
  }, [photo])

  const openMutation = useMutation({
    mutationFn: load,
    onSuccess: (blob) => {
      if (blob.type === 'application/pdf') previewPdf(blob, `${title}.pdf`, `${title} · ${student}`)
      else setPhoto(URL.createObjectURL(blob))
    },
    onError: (e) => toast.error(apiErrorMessage(e, `No se pudo abrir el ${noun}. Puede que ya se haya eliminado.`)),
  })
  const removeMutation = useMutation({
    mutationFn: async () => remove?.(),
    onSuccess: () => {
      toast.success(`${title} eliminado.`)
      onRemoved?.()
    },
    onError: (e) => toast.error(apiErrorMessage(e, `No se pudo eliminar el ${noun}.`)),
  })

  const askRemove = async () => {
    const ok = await confirm({
      title: `¿Eliminar el ${noun}?`,
      consequences: [`El archivo de ${student} se borra y no se puede recuperar.`, ...(keeps ? [keeps] : [])],
      confirmLabel: 'Eliminar',
      tone: 'danger',
    })
    if (ok) removeMutation.mutate()
  }

  return (
    <div className="mt-2 flex items-center gap-1">
      <Button variant="secondary" size="sm" disabled={openMutation.isPending} onClick={() => openMutation.mutate()}>
        <FileText className="w-3.5 h-3.5" /> {openMutation.isPending ? 'Abriendo…' : `Ver ${noun}`}
      </Button>
      {remove && (
        <IconButton label={`Eliminar el ${noun}`} disabled={removeMutation.isPending} onClick={() => void askRemove()}>
          <Trash2 className="w-4 h-4" />
        </IconButton>
      )}

      <Dialog open={!!photo} onOpenChange={(open) => !open && setPhoto(null)} title={title} description={student} className="max-w-4xl">
        {photo && <img src={photo} alt={`${title} de ${student}`} className="mx-auto max-h-[70vh] w-auto max-w-full" />}
      </Dialog>
    </div>
  )
}
