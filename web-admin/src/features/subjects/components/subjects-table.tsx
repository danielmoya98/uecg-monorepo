import type { ReactNode } from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { Copy, Edit, Trash2 } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, RowActions, SortTh } from '@/shared/ui'
import type { Subject } from '../types/subjects.types'
import type { DrawerMode } from '../hooks/use-subjects-data'

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { name: 'Nombre', code: 'Sigla', level: 'Nivel', area: 'Área', status: 'Estado' }

interface SubjectsTableProps {
  subjects: Subject[]
  isPending: boolean
  isFetching: boolean
  onAction: (mode: DrawerMode, subject: Subject) => void
  onToggleStatus?: (subject: Subject) => void
  canManage: boolean
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
  /** Orden elegido: la lista llega ordenada de la API. */
  sort?: TableSort
}

export default function SubjectsTable({
  subjects,
  isPending,
  isFetching,
  onAction,
  canManage,
  emptyState,
  sort,
}: SubjectsTableProps) {
  return (
    <SwissTableContainer viewId="subjects" sort={sort} sortColumns={SORT_COLUMNS} isFetching={isFetching} isPending={isPending}>
      <table className="w-full text-left border-collapse min-w-[700px]">
        <thead className="sticky top-0 z-20 bg-gray-50 dark:bg-uecg-card border-b border-uecg-line shadow-sm">
          <tr className="bg-gray-50 dark:bg-uecg-card border-b border-uecg-line">
            <SortTh sort={sort} column="name" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Nombre de la Asignatura
            </SortTh>
            <SortTh sort={sort} column="code" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line w-28 text-center bg-gray-50 dark:bg-uecg-card">
              Sigla
            </SortTh>
            <SortTh sort={sort} column="level" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line w-36 text-center bg-gray-50 dark:bg-uecg-card">
              Nivel
            </SortTh>
            <SortTh sort={sort} column="area" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Área de Conocimiento
            </SortTh>
            <SortTh sort={sort} column="status" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line w-28 text-center bg-gray-50 dark:bg-uecg-card">
              Estado
            </SortTh>
            {canManage && (
              <th className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-24 bg-gray-50 dark:bg-uecg-card">
                Operación
              </th>
            )}
          </tr>
        </thead>

        <tbody>
          {isPending ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-subject-${i}`} className="border-b border-uecg-line">
                <td className="px-5 py-4 border-r border-uecg-line flex items-center gap-3">
                  <Skeleton className="w-8 h-8 shrink-0" />
                  <Skeleton className="h-3 w-40" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-12 mx-auto" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-20 mx-auto" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-32" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-16 mx-auto" />
                </td>
                {canManage && (
                  <td className="px-5 py-4">
                    <Skeleton className="h-4 w-4 mx-auto" />
                  </td>
                )}
              </tr>
            ))
          ) : subjects.length === 0 ? (
            <tr>
              <td colSpan={canManage ? 6 : 5} className="p-0">
                {emptyState ?? (<SwissEmptyState
                  title="Sin materias encontradas"
                  description="No se hallaron asignaturas para los filtros seleccionados."
                />)}
              </td>
            </tr>
          ) : (
            subjects.map((subject, index) => (
              <SubjectsTableRow
                key={subject.id}
                subject={subject}
                index={index}
                onAction={onAction}
                canManage={canManage}
              />
            ))
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}

interface SubjectsTableRowProps {
  subject: Subject
  index: number
  onAction: (mode: DrawerMode, subject: Subject) => void
  canManage: boolean
}

function SubjectsTableRow({ subject, index, onAction, canManage }: SubjectsTableRowProps) {
  return (
    <tr
      className={`border-b border-uecg-line hover:bg-blue-50/20 transition-colors duration-150 animate-in fade-in slide-in-from-bottom-2 fill-mode-both ${
        !subject.isActive ? 'bg-gray-50/40 opacity-75' : ''
      }`}
      style={{ animationDelay: `${index * 30}ms` }}
    >
      {/* Nombre */}
      <td className="px-5 py-3.5 border-r border-uecg-line">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center bg-uecg-blue text-white font-black text-xs shadow-sm shrink-0">
            {(subject.code || subject.name).substring(0, 2).toUpperCase()}
          </div>
          <span className="font-black uppercase tracking-tight text-xs text-uecg-text">
            {subject.name}
          </span>
        </div>
      </td>

      {/* Sigla */}
      <td className="px-5 py-3.5 border-r border-uecg-line text-center">
        <span className="tabular-nums text-xs font-bold text-uecg-blue bg-blue-50 px-2 py-0.5 border border-blue-200">
          {subject.code || 'S/C'}
        </span>
      </td>

      {/* Nivel */}
      <td className="px-5 py-3.5 border-r border-uecg-line text-center">
        <span className="text-micro font-black uppercase tracking-widest px-2 py-0.5 border bg-gray-100 text-uecg-dark border-uecg-line">
          {subject.level}
        </span>
      </td>

      {/* Área */}
      <td className="px-5 py-3.5 border-r border-uecg-line text-xs font-bold text-uecg-gray uppercase">
        {subject.area || 'GENERAL'}
      </td>

      {/* Estado */}
      <td className="px-5 py-3.5 border-r border-uecg-line text-center">
        <span
          className={`text-micro font-black uppercase tracking-widest px-2 py-0.5 border ${
            subject.isActive
              ? 'bg-green-50 text-green-700 border-green-200'
              : 'bg-red-50 text-red-600 border-red-100'
          }`}
        >
          {subject.isActive ? 'ACTIVA' : 'INACTIVA'}
        </span>
      </td>

      {/* Acciones */}
      {canManage && (
        <td className="px-5 py-3.5 text-center">
          <RowActions
            name={subject.name}
            primary={[{ label: 'Editar', icon: <Edit />, onSelect: () => onAction('edit', subject) }]}
            more={[
              { label: 'Duplicar', icon: <Copy />, hint: 'Nueva materia con el mismo nivel y área', onSelect: () => onAction('duplicate', subject) },
              { label: 'Eliminar', icon: <Trash2 />, tone: 'danger', onSelect: () => onAction('delete', subject) },
            ]}
          />
        </td>
      )}
    </tr>
  )
}
