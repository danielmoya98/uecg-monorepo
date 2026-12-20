import { Layers, User, Shield, CheckCircle2, Download, PencilLine } from 'lucide-react'
import { SwissSearchInput, SwissSelect, Spinner, Button, DateField } from '@/shared/ui'
import type { AuditFilterOptions } from '../types/audit.types'
import { CHANGES, METHODS, RESULTS, type AuditFilterKey } from '../lib/audit-filter-options'

interface AuditToolbarProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  filters: Record<AuditFilterKey, string>
  onFiltersChange: (patch: Partial<Record<AuditFilterKey, string>>) => void
  options?: AuditFilterOptions
  onExport?: () => void
  isExporting?: boolean
}

export const AuditToolbar = ({
  searchTerm,
  onSearchChange,
  filters,
  onFiltersChange,
  options,
  onExport,
  isExporting = false,
}: AuditToolbarProps) => {
  const set = onFiltersChange
  const norm = (v: string) => (v === 'ALL' ? '' : v)

  const categoryOptions = [
    { id: 'ALL', label: 'TODAS LAS CATEGORÍAS' },
    ...(options?.categories ?? []).map((c) => ({ id: c, label: c })),
  ]
  const roleOptions = [
    { id: 'ALL', label: 'TODOS LOS ROLES' },
    ...(options?.roles ?? []).map((r) => ({ id: r, label: r.replace(/_/g, ' ') })),
  ]
  const actorOptions = [
    { id: 'ALL', label: 'TODOS LOS ACTORES' },
    ...(options?.actors ?? []).map((a) => ({ id: a.id, label: `${a.label} (${a.count})` })),
  ]

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="w-full md:w-1/2">
        <SwissSearchInput
          value={searchTerm}
          onChange={onSearchChange}
          placeholder="BUSCAR EN ACCIONES, ACTOR O RUTA..."
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
        <SwissSelect
          value={filters.category || 'ALL'}
          onChange={(v) => set({ category: norm(v) })}
          options={categoryOptions}
          placeholder="CATEGORÍA"
          icon={Layers}
        />
        <SwissSelect
          value={filters.userId || 'ALL'}
          onChange={(v) => set({ userId: norm(v) })}
          options={actorOptions}
          placeholder="ACTOR"
          icon={User}
        />
        <SwissSelect
          value={filters.role || 'ALL'}
          onChange={(v) => set({ role: norm(v) })}
          options={roleOptions}
          placeholder="ROL"
          icon={Shield}
        />
        <SwissSelect
          value={filters.method || 'ALL'}
          onChange={(v) => set({ method: norm(v) })}
          options={METHODS}
          placeholder="MÉTODO"
        />
        <SwissSelect
          value={filters.result || 'ALL'}
          onChange={(v) => set({ result: norm(v) })}
          options={RESULTS}
          placeholder="RESULTADO"
          icon={CheckCircle2}
        />
        <SwissSelect
          value={filters.changes || 'ALL'}
          onChange={(v) => set({ changes: norm(v) })}
          options={CHANGES}
          placeholder="CAMBIOS"
          icon={PencilLine}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
          Desde
          <DateField
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => set({ from: e.target.value })}
            wrapperClassName="w-44"
            className="normal-case tracking-normal text-uecg-text"
          />
        </label>
        <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
          Hasta
          <DateField
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => set({ to: e.target.value })}
            wrapperClassName="w-44"
            className="normal-case tracking-normal text-uecg-text"
          />
        </label>
        {onExport && (
          <Button variant="secondary"
            onClick={onExport}
            disabled={isExporting} className="ml-auto"
          >
            {isExporting ? <Spinner size="sm" label="" /> : <Download className="w-3.5 h-3.5" />}
            Exportar CSV
          </Button>
        )}
      </div>
    </div>
  )
}
export default AuditToolbar
