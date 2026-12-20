import { Clock, CheckCircle2, Eye, FileSearch, FolderCheck, FolderMinus, FolderX, Inbox } from 'lucide-react'
import type { TableSort } from '@/shared/lib/table-sort'
import { Badge, FolderTag, LevelBadge, RowActions, SelectBox, Skeleton, SwissEmptyState, SwissTableContainer, SortTh } from '@/shared/ui'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import type { BatchSelection } from '@/shared/hooks'
import type { RequestTab } from '../lib/request-tabs'
import { requestName } from '../lib/reviewed-requests'
import type { DataUpdateRequest } from '../types/data-updates.types'

interface DataUpdatesTableProps {
  tab: RequestTab
  requests: DataUpdateRequest[]
  isLoading: boolean
  isError?: boolean
  onRetry?: () => void
  /** Abre los cambios propuestos. Sin permiso para aprobar, no se pasa. */
  onReview?: (request: DataUpdateRequest) => void
  /** Marca o desmarca el folder físico de una fila. Sin permiso, no se pasa. */
  onToggleFolder?: (request: DataUpdateRequest) => void
  /** Hay filtros aplicados: la lista vacía no significa «sin solicitudes». */
  filtered?: boolean
  /** Orden elegido (la página ya entrega las filas ordenadas). */
  sort?: TableSort
  onClearFilters?: () => void
  /** Sin acciones en lote para el rol, no se pasa y la tabla no muestra casillas. */
  selection?: BatchSelection<DataUpdateRequest>
  /** Solicitudes cuyos cambios ya se abrieron. */
  reviewed?: ReadonlyMap<string, string>
}

const EMPTY: Record<RequestTab, { icon: typeof Inbox; title: string; description: string }> = {
  review: { icon: Inbox, title: 'No hay fichas por revisar', description: 'Cuando un tutor envíe cambios, aparecerán aquí.' },
  approved: { icon: CheckCircle2, title: 'Todavía no se aprobó ninguna ficha', description: 'Las que apruebes en esta gestión quedarán en esta lista.' },
  folder: { icon: FolderCheck, title: 'No falta ningún folder', description: 'Todas las fichas enviadas tienen su folder físico en secretaría.' },
}

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { student: 'Estudiante', course: 'Curso', date: 'Fecha' }

const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'

const formatWhen = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : '—'

export const DataUpdatesTable = ({
  tab,
  requests,
  isLoading,
  isError = false,
  onRetry,
  onReview,
  onToggleFolder,
  filtered = false,
  sort,
  onClearFilters,
  selection,
  reviewed,
}: DataUpdatesTableProps) => {
  const hasActions = !!onReview || !!onToggleFolder
  const columnCount = 4 + (selection ? 1 : 0) + (hasActions ? 1 : 0)

  return (
    <SwissTableContainer viewId="data-updates" sort={sort} sortColumns={SORT_COLUMNS} isPending={isLoading}>
      <table className="w-full text-left border-collapse min-w-[760px]">
        <thead>
          <tr className="bg-uecg-surface border-b border-uecg-line">
            {selection && (
              <th scope="col" className="px-3 py-3 text-center w-10">
                <SelectBox
                  label="Seleccionar todas las solicitudes"
                  checked={selection.isAllSelected}
                  indeterminate={selection.isIndeterminate}
                  onToggle={selection.toggleSelectAll}
                />
              </th>
            )}
            <SortTh sort={sort} column="student" className={TH}>Estudiante</SortTh>
            <SortTh sort={sort} column="course" className={TH}>Curso</SortTh>
            <SortTh sort={sort} column="date" className={TH}>{tab === 'approved' ? 'Aprobada' : 'Recibida'}</SortTh>
            <th scope="col" className={TH}>Estado</th>
            {hasActions && <th scope="col" className={`${TH} text-center w-28`}>Acciones</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-uecg-line">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={`skeleton-update-${i}`}>
                {Array.from({ length: columnCount }).map((__, j) => (
                  <td key={j} className="px-4 py-4">
                    <Skeleton className="h-4 w-full max-w-40" />
                  </td>
                ))}
              </tr>
            ))
          ) : isError ? (
            <tr>
              <td colSpan={columnCount} className="p-0">
                <SwissEmptyState variant="error" action={onRetry && { label: 'Reintentar', onClick: onRetry }} />
              </td>
            </tr>
          ) : requests.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="p-0">
                {filtered ? (
                  <SwissEmptyState variant="no-results" onClearFilters={onClearFilters} />
                ) : (
                  <SwissEmptyState {...EMPTY[tab]} />
                )}
              </td>
            </tr>
          ) : (
            requests.map((req) => {
              const student = req.enrollment?.student
              const classroom = req.enrollment?.classroom
              const approved = req.status === 'APPROVED'
              const name = requestName(req)
              const folderLabel = req.hasPhysicalFolder ? 'Desmarcar folder' : 'Marcar folder recibido'
              return (
                <tr key={req.id} className="hover:bg-uecg-surface/60 transition-colors">
                  {selection && (
                    <td className="px-3 py-3 text-center">
                      <SelectBox
                        label={`Seleccionar la solicitud de ${name}`}
                        checked={selection.isSelected(req.id)}
                        onToggle={() => selection.toggleSelect(req.id)}
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <p className="text-xs font-black text-uecg-text">{name}</p>
                    <p className="text-caption text-uecg-gray tabular-nums">
                      C.I. {student?.ci || 'sin registrar'}
                      {student?.rudeCode ? ` · RUDE ${student.rudeCode}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <LevelBadge level={classroom?.level}>{classroomLabel(classroom)}</LevelBadge>
                  </td>
                  <td className="px-4 py-3 text-xs text-uecg-gray tabular-nums whitespace-nowrap">
                    {formatWhen(tab === 'approved' ? (req.reviewedAt ?? req.createdAt) : req.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {approved ? (
                        <Badge tone="success" icon={<CheckCircle2 className="w-3 h-3" />}>Aprobada</Badge>
                      ) : (
                        <Badge tone="warning" icon={<Clock className="w-3 h-3" />}>En revisión</Badge>
                      )}
                      {!approved && req.changesCount !== undefined && (
                        <Badge>
                          {req.changesCount === 0
                            ? 'Sin diferencias'
                            : `${req.changesCount} ${req.changesCount === 1 ? 'cambio' : 'cambios'}`}
                        </Badge>
                      )}
                      {reviewed?.has(req.id) && (
                        <Badge tone="info" icon={<Eye className="w-3 h-3" />}>Revisada</Badge>
                      )}
                    </div>
                    {req.hasPhysicalFolder ? (
                      <FolderTag />
                    ) : (
                      <span className="mt-1 inline-flex items-center gap-1 text-micro font-bold uppercase tracking-widest text-uecg-warning">
                        <FolderX className="w-3.5 h-3.5" aria-hidden="true" /> Falta el folder físico
                      </span>
                    )}
                  </td>
                  {hasActions && (
                    <td className="px-4 py-3 text-center">
                      <RowActions
                        name={name}
                        primary={[
                          ...(onReview && !approved
                            ? [{ label: 'Revisar cambios', icon: <FileSearch className="w-4 h-4" />, onSelect: () => onReview(req) }]
                            : []),
                          ...(onToggleFolder
                            ? [{
                                label: folderLabel,
                                icon: req.hasPhysicalFolder ? <FolderMinus className="w-4 h-4" /> : <FolderCheck className="w-4 h-4" />,
                                onSelect: () => onToggleFolder(req),
                              }]
                            : []),
                        ]}
                      />
                    </td>
                  )}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
export default DataUpdatesTable
