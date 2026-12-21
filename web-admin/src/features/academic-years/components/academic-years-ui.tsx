import type { ReactNode } from 'react'
import { m } from 'framer-motion'
import { CalendarCheck, CalendarDays, CalendarHeart, CopyPlus, CalendarX, Plus, Edit, Settings2, CalendarOff, CalendarRange, Power, PowerOff, RefreshCcw, Trash2 } from 'lucide-react'

import { SwissSearchInput, SwissTableContainer, SwissEmptyState, Spinner, Skeleton, RowActions } from '@/shared/ui'
import { GRADING_MODE_LABEL, type AcademicYearData } from '../types/academic-years.types'
import { PageHeader, PageHeaderButton } from '@/shared/ui/page-header'

export interface AcademicYearsHeaderProps {
  onOpenCreate: () => void
}

export const AcademicYearsHeader = ({ onOpenCreate }: AcademicYearsHeaderProps) => (
  <PageHeader
    title="Años Lectivos"
    description="Configuración y administración de gestiones escolares y periodos trimestrales."
  >
    <PageHeaderButton
      id="btn-new-academic-year"
      data-tour="btn-new-academic-year"
      onClick={onOpenCreate}
      icon={Plus}
      variant="dark"
      hotkey="N"
    >
      Nueva Gestión
    </PageHeaderButton>
  </PageHeader>
)


export interface AcademicYearsToolbarProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  onResetPage: () => void
}

export const AcademicYearsToolbar = ({
  searchTerm,
  onSearchChange,
  onResetPage,
}: AcademicYearsToolbarProps) => (
  <div className="w-full md:w-1/2">
    <SwissSearchInput
      value={searchTerm}
      onChange={(val) => {
        onSearchChange(val)
        onResetPage()
      }}
      placeholder="BUSCAR GESTIÓN..."
    />
  </div>
)

const StatusBadge = ({ status }: { status: string }) => {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="text-micro font-black uppercase tracking-widest bg-uecg-blue text-white px-2 py-1 flex items-center gap-1.5 w-fit">
          <CalendarCheck className="w-3 h-3" /> Activa
        </span>
      )
    case 'PLANNING':
      return (
        <span className="text-micro font-black uppercase tracking-widest bg-yellow-100 text-yellow-700 px-2 py-1 flex items-center gap-1.5 w-fit">
          <CalendarDays className="w-3 h-3" /> Planificación
        </span>
      )
    case 'CLOSED':
      return (
        <span className="text-micro font-black uppercase tracking-widest bg-gray-200 text-gray-600 px-2 py-1 flex items-center gap-1.5 w-fit">
          <CalendarX className="w-3 h-3" /> Cerrada
        </span>
      )
    default:
      return null
  }
}

const TableRowSkeleton = () => (
  <tr className="border-b border-uecg-line h-16 bg-white">
    <td className="px-6 py-3 border-r border-uecg-line">
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-3 w-1/4 mt-2" />
    </td>
    <td className="px-6 py-3 border-r border-uecg-line">
      <Skeleton className="h-4 w-1/2" />
    </td>
    <td className="px-6 py-3 border-r border-uecg-line">
      <Skeleton className="h-5 w-20" />
    </td>
    <td className="px-6 py-3 text-center">
      <Skeleton className="h-8 w-8 mx-auto" />
    </td>
  </tr>
)

export interface AcademicYearsTableProps {
  years: AcademicYearData[]
  isLoadingData: boolean
  onEdit: (year: AcademicYearData) => void
  onOpenTrimesters: (year: AcademicYearData) => void
  onOpenHolidays?: (year: AcademicYearData) => void
  onOpenEvents?: (year: AcademicYearData) => void
  onOpenSeasons?: (year: AcademicYearData) => void
  /** Traer cursos, materias y horarios de otra gestión. */
  onOpenClone?: (year: AcademicYearData) => void
  onDelete: (year: AcademicYearData) => void
  onStatusChange: (id: string, status: 'ACTIVE' | 'CLOSED') => void
  isUpdatingStatus: boolean
  updatingId?: string
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
}

export const AcademicYearsTable = ({
  years,
  isLoadingData,
  onEdit,
  onOpenTrimesters,
  onOpenHolidays,
  onOpenEvents,
  onOpenSeasons,
  onOpenClone,
  onDelete,
  onStatusChange,
  isUpdatingStatus,
  updatingId,
  emptyState,
}: AcademicYearsTableProps) => {

  return (
    <>
      <SwissTableContainer isPending={isLoadingData}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-uecg-line">
              <th scope="col" className="px-6 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">Gestión</th>
              <th scope="col" className="px-6 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">Periodo (Inicio - Fin)</th>
              <th scope="col" className="px-6 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">Estado</th>
              <th scope="col" className="px-6 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-24">Acción</th>
            </tr>
          </thead>
          <m.tbody layout>
            {isLoadingData ? (
              Array.from({ length: 5 }).map((_, index) => (
                <TableRowSkeleton key={index} />
              ))
            ) : years.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-0">
                  {emptyState ?? (<SwissEmptyState
                    title="No se encontraron gestiones"
                    description="No hay años lectivos registrados para el criterio de búsqueda."
                  />)}
                </td>
              </tr>
            ) : (
              years.map((y: AcademicYearData) => (
                <m.tr
                  layout
                  key={y.id}
                  className="border-b border-uecg-line hover:bg-blue-50/20 transition-colors bg-white h-16"
                >
                  <td className="px-6 py-3 border-r border-uecg-line">
                    <p className="font-black uppercase tracking-tight text-uecg-text text-sm leading-none">{y.name}</p>
                    <p className="text-micro text-uecg-gray font-bold mt-1.5 tracking-widest leading-none">AÑO: {y.year} · {GRADING_MODE_LABEL[y.gradingMode ?? 'DIRECT_SHEET'].toUpperCase()}</p>
                  </td>
                  <td className="px-6 py-3 border-r border-uecg-line tabular-nums text-xs font-bold text-uecg-gray tracking-widest">
                    {y.startDate.substring(0, 10)} <span className="text-uecg-blue mx-2 font-sans">→</span> {y.endDate.substring(0, 10)}
                  </td>
                  <td className="px-6 py-3 border-r border-uecg-line">
                    <StatusBadge status={y.status} />
                  </td>
                  <td className="px-6 py-3 text-center">
                    {isUpdatingStatus && updatingId === y.id ? (
                      <span className="inline-flex h-8 w-8 items-center justify-center text-uecg-blue" role="status" aria-label="Actualizando gestión">
                        <Spinner size="md" label="" />
                      </span>
                    ) : (
                      <RowActions
                        name={y.name}
                        menuLabel={`Opciones de gestión para ${y.name}`}
                        disabled={isUpdatingStatus}
                        primary={[{ label: 'Editar datos', icon: <Edit />, onSelect: () => onEdit(y) }]}
                        more={[
                          {
                            label: 'Configurar trimestres',
                            icon: <Settings2 />,
                            onSelect: () => onOpenTrimesters(y),
                            attrs: { id: 'btn-open-trimesters', 'data-tour': 'btn-open-trimesters' },
                          },
                          ...(onOpenHolidays ? [{ label: 'Feriados', icon: <CalendarOff />, onSelect: () => onOpenHolidays(y) }] : []),
                          ...(onOpenEvents ? [{ label: 'Eventos', icon: <CalendarHeart />, onSelect: () => onOpenEvents(y) }] : []),
                          ...(onOpenSeasons ? [{ label: 'Temporadas y días lectivos', icon: <CalendarRange />, onSelect: () => onOpenSeasons(y) }] : []),
                          ...(onOpenClone && y.status !== 'CLOSED'
                            ? [{ label: 'Copiar de otra gestión', icon: <CopyPlus />, onSelect: () => onOpenClone(y) }]
                            : []),
                          ...(y.status === 'PLANNING'
                            ? [{ label: 'Activar gestión', icon: <Power />, separatorBefore: true, onSelect: () => onStatusChange(y.id, 'ACTIVE') }]
                            : []),
                          ...(y.status === 'ACTIVE'
                            ? [{ label: 'Cerrar gestión', icon: <PowerOff />, separatorBefore: true, onSelect: () => onStatusChange(y.id, 'CLOSED') }]
                            : []),
                          ...(y.status === 'CLOSED'
                            ? [{ label: 'Reactivar gestión', icon: <RefreshCcw />, separatorBefore: true, onSelect: () => onStatusChange(y.id, 'ACTIVE') }]
                            : []),
                          ...(y.status === 'PLANNING'
                            ? [{ label: 'Eliminar', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => onDelete(y) }]
                            : []),
                        ]}
                      />
                    )}
                  </td>
                </m.tr>
              ))
            )}
          </m.tbody>
        </table>
      </SwissTableContainer>

    </>
  )
}
