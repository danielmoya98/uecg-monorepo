import type { ReactNode } from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { Copy, Edit3, Trash2, ShieldAlert, MapPin, UserCheck, Users } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, RowActions, SortTh } from '@/shared/ui'
import { GRADE_DISPLAY_MAP, type Classroom } from '../types/classrooms.types'
import { levelClasses } from '@/shared/lib/level-colors'

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { course: 'Curso', shift: 'Turno', capacity: 'Capacidad', room: 'Aula', advisor: 'Tutor' }

interface ClassroomsTableProps {
  classrooms: Classroom[]
  isPending: boolean
  isFetching: boolean
  currentYearExists: boolean
  onAction: (action: 'edit' | 'parallel' | 'delete', classroom: Classroom) => void
  canManage: boolean
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
  /** Orden elegido: la lista llega ordenada de la API. */
  sort?: TableSort
}

const SHIFT_LABELS: Record<string, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
}

export const ClassroomsTable = ({
  classrooms,
  isPending,
  isFetching,
  currentYearExists,
  onAction,
  canManage,
  emptyState,
  sort,
}: ClassroomsTableProps) => {
  if (!currentYearExists && !isPending) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center border border-yellow-200 bg-yellow-50/50 shadow-sm w-full min-h-[300px]">
        <ShieldAlert className="w-10 h-10 text-yellow-600 mb-4 animate-bounce" />
        <h3 className="text-sm font-black uppercase tracking-tight text-yellow-800">
          Sin Gestión Académica Activa
        </h3>
        <p className="text-micro text-yellow-700/80 uppercase tracking-widest leading-relaxed max-w-sm mt-2">
          Debe activar o crear una gestión escolar vigente en el panel de administradores para listar o registrar aulas.
        </p>
      </div>
    )
  }

  return (
    <SwissTableContainer viewId="classrooms" sort={sort} sortColumns={SORT_COLUMNS} isFetching={isFetching} isPending={isPending}>
      <table className="w-full text-left border-collapse whitespace-nowrap">
        <thead className="sticky top-0 z-20 bg-gray-50 dark:bg-uecg-card border-b border-uecg-line shadow-sm">
          <tr className="bg-gray-50 dark:bg-uecg-card border-b border-uecg-line text-uecg-gray font-black text-micro uppercase tracking-widest select-none">
            <SortTh sort={sort} column="course" className="px-6 py-3.5 border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">Código / Aula</SortTh>
            <th className="px-6 py-3.5 border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">Nivel Educativo</th>
            <SortTh sort={sort} column="shift" className="px-6 py-3.5 border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">Turno</SortTh>
            <SortTh sort={sort} column="capacity" className="px-6 py-3.5 border-r border-uecg-line text-center bg-gray-50 dark:bg-uecg-card">Capacidad</SortTh>
            <SortTh sort={sort} column="room" className="px-6 py-3.5 border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">Aula Física (Base)</SortTh>
            <SortTh sort={sort} column="advisor" className="px-6 py-3.5 border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">Asesor / Tutor</SortTh>
            {canManage && <th className="px-6 py-3.5 text-center bg-gray-50 dark:bg-uecg-card">Acciones</th>}
          </tr>
        </thead>

        <tbody>
          {isPending ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-classroom-${i}`} className="border-b border-uecg-line">
                <td className="px-6 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-28" />
                </td>
                <td className="px-6 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-20" />
                </td>
                <td className="px-6 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-16" />
                </td>
                <td className="px-6 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-12 mx-auto" />
                </td>
                <td className="px-6 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-24" />
                </td>
                <td className="px-6 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-32" />
                </td>
                {canManage && (
                  <td className="px-6 py-4">
                    <Skeleton className="h-4 w-12 mx-auto" />
                  </td>
                )}
              </tr>
            ))
          ) : classrooms.length === 0 ? (
            <tr>
              <td colSpan={canManage ? 7 : 6} className="p-0">
                {emptyState ?? (<SwissEmptyState
                  title="Sin Aulas Registradas"
                  description="No se encontraron aulas académicas para los filtros seleccionados en la gestión vigente."
                />)}
              </td>
            </tr>
          ) : (
            classrooms.map((c, index) => (
              <tr
                key={c.id}
                className="border-b border-uecg-line hover:bg-blue-50/20 transition-colors text-uecg-text animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                style={{ animationDelay: `${index * 30}ms` }}
              >
                {/* Código / Aula */}
                <td className="px-6 py-4 border-r border-uecg-line font-black uppercase text-xs text-uecg-dark tracking-tighter">
                  {GRADE_DISPLAY_MAP[c.grade] || c.grade} "{c.section}"
                </td>

                {/* Nivel */}
                <td className="px-6 py-4 border-r border-uecg-line">
                  <span className={`px-2 py-1 text-micro font-bold uppercase tracking-widest border ${
                    levelClasses(c.level, 'soft')
                  }`}>
                    {c.level}
                  </span>
                </td>

                {/* Turno */}
                <td className="px-6 py-4 border-r border-uecg-line text-micro font-bold uppercase tracking-widest text-uecg-text">
                  {SHIFT_LABELS[c.shift] || c.shift}
                </td>

                {/* Capacidad */}
                <td className="px-6 py-4 border-r border-uecg-line text-center">
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-xs font-black text-uecg-dark flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-uecg-blue" />
                      {c.capacity}
                    </span>
                    <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-0.5">
                      Cupos Máx.
                    </span>
                  </div>
                </td>

                {/* Aula Física */}
                <td className="px-6 py-4 border-r border-uecg-line text-micro font-bold uppercase tracking-widest">
                  {c.baseRoom ? (
                    <span className="flex items-center gap-1.5 text-uecg-dark">
                      <MapPin className="w-3.5 h-3.5 text-uecg-gray shrink-0" />
                      {c.baseRoom.name}
                    </span>
                  ) : (
                    <span className="text-gray-400 font-medium italic">Sin Asignar</span>
                  )}
                </td>

                {/* Tutor */}
                <td className="px-6 py-4 border-r border-uecg-line text-micro font-bold uppercase tracking-widest">
                  {c.advisor ? (
                    <span className="flex items-center gap-1.5 text-uecg-dark">
                      <UserCheck className="w-3.5 h-3.5 text-uecg-blue shrink-0" />
                      {c.advisor.fullName}
                    </span>
                  ) : (
                    <span className="text-gray-400 font-medium italic">Sin Asesor</span>
                  )}
                </td>

                {/* Acciones */}
                {canManage && (
                  <td className="px-6 py-4 text-center">
                    <RowActions
                      name={`${GRADE_DISPLAY_MAP[c.grade] || c.grade} "${c.section}"`}
                      primary={[{ label: 'Editar', icon: <Edit3 />, onSelect: () => onAction('edit', c) }]}
                      more={[
                        { label: 'Crear paralelo', icon: <Copy />, hint: 'Mismo grado y turno, letra siguiente', onSelect: () => onAction('parallel', c) },
                        { label: 'Eliminar', icon: <Trash2 />, tone: 'danger', onSelect: () => onAction('delete', c) },
                      ]}
                    />
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
export default ClassroomsTable
