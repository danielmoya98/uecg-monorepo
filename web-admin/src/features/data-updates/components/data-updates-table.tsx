import { ShieldAlert, Inbox, Eye } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, Button, SelectBox, FolderTag } from '@/shared/ui'
import type { BatchSelection } from '@/shared/hooks'
import { requestName } from '../lib/reviewed-requests'
import type { DataUpdateRequest } from '../types/data-updates.types'

interface DataUpdatesTableProps {
  requests: DataUpdateRequest[]
  isLoading: boolean
  onAudit: (request: DataUpdateRequest) => void
  canManage: boolean
  /** Hay una búsqueda aplicada: la lista vacía no significa «sin pendientes». */
  filtered?: boolean
  /** Sin acciones en lote para el rol, no se pasa y la tabla no muestra casillas. */
  selection?: BatchSelection<DataUpdateRequest>
  /** Solicitudes cuyos cambios ya se abrieron. */
  reviewed?: ReadonlyMap<string, string>
}

export const DataUpdatesTable = ({
  requests,
  isLoading,
  onAudit,
  canManage,
  filtered = false,
  selection,
  reviewed,
}: DataUpdatesTableProps) => {
  const columnCount = (canManage ? 4 : 3) + (selection ? 1 : 0)

  return (
    <SwissTableContainer isPending={isLoading}>
      <table className="w-full text-left whitespace-nowrap border-collapse min-w-[600px]">
        <thead>
          <tr className="bg-gray-50 border-b border-uecg-line">
            {selection && (
              <th scope="col" className="px-3 py-3 border-r border-uecg-line text-center w-10">
                <SelectBox
                  label="Seleccionar todas las solicitudes"
                  checked={selection.isAllSelected}
                  indeterminate={selection.isIndeterminate}
                  onToggle={selection.toggleSelectAll}
                />
              </th>
            )}
            <th scope="col" className="px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
              Fecha Recepción
            </th>
            <th scope="col" className="px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
              Estudiante Solicitante
            </th>
            <th scope="col" className="px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
              Ubicación Académica
            </th>
            {canManage && (
              <th scope="col" className="px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-32">
                Acción
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={`skeleton-update-${i}`} className="border-b border-uecg-line">
                {selection && (
                  <td className="px-3 py-4 border-r border-uecg-line">
                    <Skeleton className="w-4 h-4 mx-auto" />
                  </td>
                )}
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-3 w-24" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-3 w-40 mb-2" />
                  <Skeleton className="h-2 w-24" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-24" />
                </td>
                {canManage && (
                  <td className="px-4 py-4">
                    <Skeleton className="h-8 w-20 mx-auto" />
                  </td>
                )}
              </tr>
            ))
          ) : requests.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="p-0">
                <SwissEmptyState
                  icon={Inbox}
                  title={filtered ? 'Ninguna solicitud coincide con la búsqueda' : 'No hay solicitudes pendientes'}
                  description={filtered ? 'Prueba con otro nombre o quita la búsqueda.' : 'No hay actualizaciones de datos pendientes por revisar.'}
                />
              </td>
            </tr>
          ) : (
            requests.map((req, index) => {
              const student = req.enrollment?.student
              const classroom = req.enrollment?.classroom
              return (
                <tr
                  key={req.id}
                  className="border-b border-uecg-line hover:bg-blue-50/30 transition-colors group animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  {selection && (
                    <td className="px-3 py-4 border-r border-uecg-line text-center">
                      <SelectBox
                        label={`Seleccionar la solicitud de ${requestName(req)}`}
                        checked={selection.isSelected(req.id)}
                        onToggle={() => selection.toggleSelect(req.id)}
                      />
                    </td>
                  )}
                  <td className="px-4 py-4 border-r border-uecg-line text-caption font-bold text-uecg-gray tracking-widest uppercase">
                    {new Date(req.createdAt).toLocaleString('es-BO', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="px-4 py-4 border-r border-uecg-line">
                    <p className="font-black uppercase tracking-tight text-sm text-uecg-dark">
                      {student?.names || ''} {student?.lastNamePaterno || ''}
                    </p>
                    <p className="text-micro font-bold text-uecg-blue uppercase tracking-widest mt-0.5 bg-blue-50 px-2 py-0.5 inline-block border border-blue-100">
                      CI: {student?.ci || 'S/N'}
                    </p>
                    {req.changesCount !== undefined && (
                      <span
                        className={`ml-2 text-micro font-black uppercase tracking-widest px-2 py-0.5 inline-block border ${
                          req.changesCount === 0
                            ? 'bg-gray-50 text-gray-500 border-gray-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {req.changesCount === 0
                          ? 'Sin diferencias'
                          : `${req.changesCount} ${req.changesCount === 1 ? 'cambio' : 'cambios'}`}
                      </span>
                    )}
                    {reviewed?.has(req.id) && (
                      <span className="ml-2 inline-flex items-center gap-1 border border-green-200 bg-green-50 px-2 py-0.5 text-micro font-black uppercase tracking-widest text-green-700 dark:border-green-800 dark:bg-green-950/40 dark:text-green-400">
                        <Eye className="w-3 h-3" aria-hidden="true" /> Revisada
                      </span>
                    )}
                    {req.hasPhysicalFolder && (
                      <div>
                        <FolderTag />
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-4 border-r border-uecg-line">
                    <span className="text-micro font-black uppercase tracking-widest px-2 py-1.5 bg-gray-50 text-uecg-dark border border-uecg-line shadow-sm">
                      {classroom?.grade || 'S/N'} "{classroom?.section || ''}" — {classroom?.level || 'S/N'}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-4 py-4 text-center">
                      <Button variant="secondary" size="lg"
                        onClick={() => onAudit(req)} className="w-full"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Auditar
                      </Button>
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
