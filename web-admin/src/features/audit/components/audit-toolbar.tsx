import { Layers, User, Shield, CheckCircle2, X, Download } from 'lucide-react'
import { SwissSearchInput, SwissSelect, Spinner, Button, DateField } from '@/shared/ui'
import type { AuditFilterOptions, AuditFilters } from '../types/audit.types'

interface AuditToolbarProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  onResetPage: () => void
  filters: AuditFilters
  onFiltersChange: (filters: AuditFilters) => void
  options?: AuditFilterOptions
  onExport?: () => void
  isExporting?: boolean
}

const METHODS = [
  { id: 'ALL', label: 'TODOS LOS MÉTODOS' },
  { id: 'POST', label: 'POST · CREAR' },
  { id: 'PATCH', label: 'PATCH · EDITAR' },
  { id: 'PUT', label: 'PUT · REEMPLAZAR' },
  { id: 'DELETE', label: 'DELETE · ELIMINAR' },
]

const RESULTS = [
  { id: 'ALL', label: 'CUALQUIER RESULTADO' },
  { id: 'SUCCESS', label: 'EXITOSAS' },
  { id: 'ERROR', label: 'CON ERROR' },
]


export const AuditToolbar = ({
  searchTerm,
  onSearchChange,
  onResetPage,
  filters,
  onFiltersChange,
  options,
  onExport,
  isExporting = false,
}: AuditToolbarProps) => {
  const set = (patch: Partial<AuditFilters>) => onFiltersChange({ ...filters, ...patch })
  const norm = (v: string) => (v === 'ALL' ? '' : v)
  const hasFilters = Object.values(filters).some(Boolean)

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
          onChange={(val) => {
            onSearchChange(val)
            onResetPage()
          }}
          placeholder="BUSCAR EN ACCIONES, ACTOR O RUTA... (CTRL+K)"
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
          onChange={(v) => set({ result: norm(v) as AuditFilters['result'] })}
          options={RESULTS}
          placeholder="RESULTADO"
          icon={CheckCircle2}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
          Desde
          <DateField
            value={filters.from?.slice(0, 10) ?? ''}
            onChange={(e) => set({ from: e.target.value ? `${e.target.value}T00:00:00-04:00` : '' })}
            wrapperClassName="w-44"
            className="normal-case tracking-normal text-uecg-text"
          />
        </label>
        <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
          Hasta
          <DateField
            value={filters.to?.slice(0, 10) ?? ''}
            onChange={(e) => set({ to: e.target.value ? `${e.target.value}T23:59:59-04:00` : '' })}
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
        {hasFilters && (
          <Button variant="secondary"
            onClick={() => onFiltersChange({})}
          >
            <X className="w-3.5 h-3.5" /> Limpiar filtros
          </Button>
        )}
      </div>
    </div>
  )
}
export default AuditToolbar
