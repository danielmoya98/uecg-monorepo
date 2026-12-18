import { ArrowLeft } from 'lucide-react'
import { Button } from '@/shared/ui'
import type { CarnetHistoryEntry, CarnetIssueReason } from '../types/identity.types'

const REASON_LABEL: Record<CarnetIssueReason, { label: string; tone: string }> = {
  EMISION: { label: 'Emitido', tone: 'text-uecg-blue' },
  LOTE: { label: 'Impreso en lote', tone: 'text-uecg-gray' },
  REPOSICION_PERDIDA: { label: 'Repuesto por pérdida', tone: 'text-amber-600' },
  REPOSICION_DETERIORO: { label: 'Repuesto por deterioro', tone: 'text-amber-600' },
  REVOCACION: { label: 'Anulado', tone: 'text-uecg-danger' },
}

const dateFmt = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

interface CarnetHistoryListProps {
  history: CarnetHistoryEntry[]
  onBack: () => void
}

/** Quién emitió, repuso o anuló el carnet, cuándo y con qué versión del QR. */
export function CarnetHistoryList({ history, onBack }: CarnetHistoryListProps) {
  const replacements = history.filter((h) => h.reason.startsWith('REPOSICION')).length

  return (
    <div className="flex-1 flex flex-col gap-4 bg-uecg-card border border-uecg-line p-6 shadow-sm overflow-y-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black uppercase tracking-widest text-uecg-dark">Historial del carnet</h3>
          <p className="mt-1 text-caption text-uecg-gray">
            {replacements > 0
              ? `${replacements} ${replacements === 1 ? 'reposición' : 'reposiciones'} registradas.`
              : 'Sin reposiciones registradas.'}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" /> Volver
        </Button>
      </div>

      {history.length === 0 ? (
        <p className="text-caption text-uecg-gray">Aún no hay movimientos registrados.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-uecg-line border-y border-uecg-line">
          {history.map((h) => {
            const meta = REASON_LABEL[h.reason] ?? { label: h.reason, tone: 'text-uecg-gray' }
            return (
              <li key={h.id} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={`text-caption font-black uppercase tracking-wide ${meta.tone}`}>{meta.label}</span>
                  <span className="text-micro tabular-nums text-uecg-gray">v{h.version}</span>
                </div>
                <p className="mt-0.5 text-caption text-uecg-gray">
                  {dateFmt.format(new Date(h.createdAt))}
                  {h.issuedBy ? ` · ${h.issuedBy}` : ''}
                </p>
                {h.note && <p className="mt-1 text-caption text-uecg-text">“{h.note}”</p>}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
