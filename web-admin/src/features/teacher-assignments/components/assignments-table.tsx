import { sortRows } from '@/shared/lib/table-sort'
import { useTableSort } from '@/shared/hooks/use-table-sort'
import { Trash2, UserCheck, BookOpen, CalendarClock } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, RowActions, SortTh } from '@/shared/ui'
import type { TeacherAssignment } from '../types/teacher-assignments.types'

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { subject: 'Materia', teacher: 'Docente', periods: 'Períodos' }

interface AssignmentsTableProps {
  assignments: TeacherAssignment[]
  isFetching?: boolean
  isPending?: boolean
  onDeleteRequest: (assignment: TeacherAssignment) => void
  onReassignRequest?: (assignment: TeacherAssignment) => void
  onSubstitutionRequest?: (assignment: TeacherAssignment) => void
  canManage: boolean
  /** Períodos por semana de cada asignación; `undefined` mientras carga el horario. */
  periods?: ReadonlyMap<string, number>
}

const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'

export const AssignmentsTable = ({
  assignments,
  isFetching = false,
  isPending = false,
  onDeleteRequest,
  onReassignRequest,
  onSubstitutionRequest,
  canManage,
  periods,
}: AssignmentsTableProps) => {
  const columns = canManage ? 4 : 3
  const sort = useTableSort()
  const rows = sortRows(assignments, sort.value, {
    subject: (a) => a.subject.name,
    teacher: (a) => a.teacher?.fullName,
    periods: (a) => periods?.get(a.id) ?? 0,
  })
  const showSkeleton = isPending || (isFetching && assignments.length === 0)
  const total = periods && assignments.reduce((sum, a) => sum + (periods.get(a.id) ?? 0), 0)

  return (
    <SwissTableContainer viewId="assignments" sort={sort} sortColumns={SORT_COLUMNS} compact isFetching={isFetching} isPending={isPending}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-uecg-surface border-b border-uecg-line">
            <SortTh sort={sort} column="subject" className={TH}>Materia</SortTh>
            <SortTh sort={sort} column="teacher" className={TH}>Docente</SortTh>
            <SortTh sort={sort} column="periods" className={`${TH} text-right`}>Períodos por semana</SortTh>
            {canManage && <th scope="col" className={`${TH} text-center w-28`}>Acciones</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-uecg-line">
          {showSkeleton ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={`assign-sk-${i}`}>
                {Array.from({ length: columns }).map((__, j) => (
                  <td key={j} className="px-4 py-4">
                    <Skeleton className="h-4 w-full max-w-40" />
                  </td>
                ))}
              </tr>
            ))
          ) : assignments.length === 0 ? (
            <tr>
              <td colSpan={columns} className="p-0">
                <SwissEmptyState
                  icon={BookOpen}
                  title="Sin materias asignadas"
                  description="Este curso aún no tiene materias asignadas a ningún docente."
                />
              </td>
            </tr>
          ) : (
            rows.map((a) => {
              const count = periods?.get(a.id) ?? 0
              return (
                <tr key={a.id} className="hover:bg-uecg-surface/60 transition-colors">
                  <td className="px-4 py-3 text-xs font-black text-uecg-text">{a.subject.name}</td>
                  <td className="px-4 py-3 text-xs text-uecg-text">{a.teacher.fullName}</td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums">
                    {!periods ? (
                      <span className="text-uecg-gray">…</span>
                    ) : count ? (
                      <span className="font-black text-uecg-text">{count}</span>
                    ) : (
                      <span className="text-uecg-warning">Sin horario</span>
                    )}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-center">
                      <RowActions
                        name={a.subject.name}
                        primary={
                          onReassignRequest
                            ? [{ label: 'Cambiar docente', icon: <UserCheck className="w-4 h-4" />, onSelect: () => onReassignRequest(a) }]
                            : []
                        }
                        more={[
                          ...(onSubstitutionRequest
                            ? [{ label: 'Suplencias', icon: <CalendarClock />, onSelect: () => onSubstitutionRequest(a) }]
                            : []),
                          { label: 'Eliminar asignación', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => onDeleteRequest(a) },
                        ]}
                      />
                    </td>
                  )}
                </tr>
              )
            })
          )}
        </tbody>
        {!showSkeleton && assignments.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-uecg-line bg-uecg-surface">
              <td colSpan={2} className="px-4 py-3 text-caption font-black uppercase tracking-widest text-uecg-gray">
                Total del curso
              </td>
              <td className="px-4 py-3 text-right text-sm font-black tabular-nums text-uecg-text">{total ?? '…'}</td>
              {canManage && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </SwissTableContainer>
  )
}

export default AssignmentsTable
