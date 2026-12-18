import { useState } from 'react'
import { RefreshCcw, ShieldAlert } from 'lucide-react'
import { Button, Spinner, SwissTextarea } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import type { CarnetReissueReason } from '../types/identity.types'

const REASONS: { value: CarnetReissueReason; label: string; hint: string }[] = [
  {
    value: 'PERDIDA',
    label: 'Se perdió o se lo robaron',
    hint: 'Si alguien presenta el carnet perdido, portería lo verá como inválido.',
  },
  {
    value: 'DETERIORO',
    label: 'Está roto o ilegible',
    hint: 'Retira el carnet dañado al entregar el nuevo: ya no servirá.',
  },
]

interface CarnetReissueFormProps {
  isSubmitting: boolean
  onCancel: () => void
  onSubmit: (reason: CarnetReissueReason, note?: string) => void
}

/** Reposición en un paso: anula el carnet vigente y emite uno nuevo con otro QR. */
export function CarnetReissueForm({ isSubmitting, onCancel, onSubmit }: CarnetReissueFormProps) {
  const [reason, setReason] = useState<CarnetReissueReason>('PERDIDA')
  const [note, setNote] = useState('')

  return (
    <form
      className="flex-1 flex flex-col gap-5 bg-uecg-card border border-uecg-line p-6 shadow-sm overflow-y-auto"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(reason, note.trim() || undefined)
      }}
    >
      <div>
        <h3 className="text-sm font-black uppercase tracking-widest text-uecg-dark">Reponer carnet</h3>
        <p className="mt-1 text-caption text-uecg-gray leading-relaxed">
          El carnet actual queda anulado al instante y se emite uno nuevo con otro código QR. Después descarga e
          imprime el nuevo.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-micro font-black uppercase tracking-widest text-uecg-gray">Motivo</legend>
        {REASONS.map((r) => (
          <label
            key={r.value}
            className={cn(
              'flex cursor-pointer gap-3 border p-3 transition-colors',
              reason === r.value ? 'border-uecg-blue bg-uecg-blue/5' : 'border-uecg-line hover:border-uecg-line-strong',
            )}
          >
            <input
              type="radio"
              name="carnet-reissue-reason"
              value={r.value}
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
              className="mt-1 accent-uecg-blue"
            />
            <span>
              <span className="block text-sm font-bold text-uecg-text">{r.label}</span>
              <span className="block text-caption text-uecg-gray">{r.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">Detalle (opcional)</span>
        <SwissTextarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="Ej. lo perdió en el recreo del lunes"
          className="w-full resize-none border border-uecg-line bg-uecg-card px-3 py-2 text-sm text-uecg-text outline-none focus:border-uecg-blue"
        />
      </label>

      <p className="flex items-start gap-2 border-l-2 border-amber-500 bg-amber-50/70 px-3 py-2 text-caption text-uecg-gray dark:bg-amber-500/10">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        La app del estudiante mostrará el carnet nuevo la próxima vez que lo abra.
      </p>

      <div className="mt-auto flex gap-3">
        <Button type="button" variant="secondary" size="lg" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="flex-1">
          {isSubmitting ? <Spinner size="sm" label="" /> : <RefreshCcw className="h-4 w-4" />}
          Anular y emitir nuevo
        </Button>
      </div>
    </form>
  )
}
