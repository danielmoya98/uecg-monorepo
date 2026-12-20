import { sortRows } from '@/shared/lib/table-sort'
import { useTableSort } from '@/shared/hooks/use-table-sort'
import type { ReactNode } from 'react'
import { Edit2, Trash2 } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, RowActions, SortTh } from '@/shared/ui'
import type { PhysicalSpace } from '../types/physical-spaces.types'

const SpaceBadge = ({ type }: { type: string }) => {
  let bgColor = 'bg-uecg-blue'
  let letter = 'S'

  if (type === 'LABORATORIO') {
    bgColor = 'bg-indigo-600'
    letter = 'L'
  }
  if (type === 'CANCHA') {
    bgColor = 'bg-green-600'
    letter = 'C'
  }
  if (type === 'AUDITORIO') {
    bgColor = 'bg-purple-600'
    letter = 'A'
  }
  if (type === 'OTRO') {
    bgColor = 'bg-gray-600'
    letter = 'O'
  }

  return (
    <div
      className={`w-10 h-10 flex items-center justify-center ${bgColor} text-white font-black text-lg shadow-sm shrink-0`}
    >
      {letter}
    </div>
  )
}

interface RowProps {
  space: PhysicalSpace
  index: number
  onEdit: (space: PhysicalSpace) => void
  onDeletePrompt: (space: PhysicalSpace) => void
  canManage: boolean
}

const PhysicalSpacesTableRow = ({ space, index, onEdit, onDeletePrompt, canManage }: RowProps) => {
  return (
    <tr
      className="border-b border-uecg-line hover:bg-blue-50/30 transition-colors group animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <td className="px-4 py-3.5 border-r border-uecg-line">
        <div className="flex items-center gap-4">
          <SpaceBadge type={space.type} />
          <div>
            <p className="font-black uppercase tracking-tight text-xs text-uecg-dark">{space.name}</p>
            <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-0.5">
              ID: {space.id.split('-')[0]}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3.5 border-r border-uecg-line">
        <span className="text-micro font-black uppercase tracking-widest px-2.5 py-1 bg-gray-50 text-uecg-dark border border-uecg-line shadow-sm">
          {space.type}
        </span>
      </td>
      <td className="px-4 py-3.5 border-r border-uecg-line text-center">
        {space.isActive ? (
          <span className="inline-flex items-center text-micro font-black uppercase tracking-widest text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 shadow-sm">
            <span className="w-1.5 h-1.5 bg-green-500 mr-2 rounded-full animate-pulse" /> ACTIVO
          </span>
        ) : (
          <span className="inline-flex items-center text-micro font-black uppercase tracking-widest text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 shadow-sm">
            <span className="w-1.5 h-1.5 bg-red-500 mr-2 rounded-full" /> INACTIVO
          </span>
        )}
      </td>

      {canManage && (
        <td className="px-4 py-3.5 text-center">
          <RowActions
            name={space.name}
            menuLabel={`Acciones del espacio ${space.name}`}
            primary={[{ label: 'Editar', icon: <Edit2 />, onSelect: () => onEdit(space) }]}
            more={[
              { label: 'Eliminar', icon: <Trash2 />, tone: 'danger', separatorBefore: true, onSelect: () => onDeletePrompt(space) },
            ]}
          />
        </td>
      )}
    </tr>
  )
}

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { name: 'Nombre', type: 'Tipo', status: 'Estado' }

const SORT_KEYS = {
  name: (s: PhysicalSpace) => s.name,
  type: (s: PhysicalSpace) => s.type,
  status: (s: PhysicalSpace) => (s.isActive ? 0 : 1),
}

interface TableProps {
  spaces: PhysicalSpace[]
  isPending: boolean
  onEdit: (space: PhysicalSpace) => void
  onDeletePrompt: (space: PhysicalSpace) => void
  canManage: boolean
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
}

export default function PhysicalSpacesTable({
  spaces,
  isPending,
  onEdit,
  onDeletePrompt,
  canManage,
  emptyState,
}: TableProps) {
  const columnCount = canManage ? 4 : 3
  const sort = useTableSort()
  const rows = sortRows(spaces, sort.value, SORT_KEYS)

  return (
    <SwissTableContainer viewId="physical-spaces" sort={sort} sortColumns={SORT_COLUMNS} isPending={isPending}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-gray-50 border-b border-uecg-line">
            <SortTh sort={sort} column="name" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
              Nombre / Identificador
            </SortTh>
            <SortTh sort={sort} column="type" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
              Tipo de Espacio
            </SortTh>
            <SortTh sort={sort} column="status" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center">
              Estado
            </SortTh>
            {canManage && (
              <th className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray text-center">
                Acciones
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {isPending ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`loader-${i}`} className="border-b border-uecg-line">
                <td colSpan={columnCount} className="px-4 py-6 bg-white">
                  <Skeleton className="h-6 w-3/4" />
                </td>
              </tr>
            ))
          ) : spaces.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="p-0">
                {emptyState ?? (<SwissEmptyState
                  title="No se encontraron registros"
                  description="Intente cambiar los filtros o el término de búsqueda."
                />)}
              </td>
            </tr>
          ) : (
            rows.map((space, index) => (
              <PhysicalSpacesTableRow
                key={space.id}
                space={space}
                index={index}
                onEdit={onEdit}
                onDeletePrompt={onDeletePrompt}
                canManage={canManage}
              />
            ))
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
