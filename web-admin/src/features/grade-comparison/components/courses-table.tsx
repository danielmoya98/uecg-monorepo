import { List } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { sortRows, type TableSort } from '@/shared/lib/table-sort'
import { RowActions, SortTh, SwissTableContainer } from '@/shared/ui'
import { score, weakestSubject } from '../lib/compare'
import type { ComparedCourse } from '../types/grade-comparison.types'

const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'
const SORT_COLUMNS = { course: 'Curso', average: 'Promedio', failing: 'Reprueban' }

interface Props {
  courses: ComparedCourse[]
  period: string
  passingScore: number
  sort: TableSort
  onOpen: (assignmentId: string) => void
  /** Va a la lista de materias de ese grado. */
  onSeeSubjects: (course: ComparedCourse) => void
}

/** Un curso por fila: cómo le va en conjunto y en qué materia necesita más apoyo. */
export function CoursesTable({ courses, period, passingScore, sort, onOpen, onSeeSubjects }: Props) {
  const rows = sortRows(courses, sort.value, {
    // La API ya los envía por nivel, grado y paralelo.
    course: (c: ComparedCourse) => courses.indexOf(c),
    average: (c: ComparedCourse) => c.totals[period]?.average,
    failing: (c: ComparedCourse) => {
      const t = c.totals[period]
      return t && t.failing / t.graded
    },
  })
  return (
    <SwissTableContainer viewId="grade-comparison-courses" fixedColumns={['Curso']} sort={sort} sortColumns={SORT_COLUMNS}>
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="border-b border-uecg-line bg-uecg-surface">
            <SortTh sort={sort} column="course" className={TH}>Curso</SortTh>
            <SortTh sort={sort} column="average" className={TH}>Promedio</SortTh>
            <SortTh sort={sort} column="failing" className={TH}>Reprueban alguna</SortTh>
            <th scope="col" className={TH}>Materia más baja</th>
            <th scope="col" className={`${TH} w-24 text-center`}>Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-uecg-line">
          {rows.map((c) => {
            const total = c.totals[period]
            const weakest = weakestSubject(c, period)
            return (
              <tr key={c.id} className="transition-colors hover:bg-uecg-surface/60">
                <td className="px-4 py-3 text-xs font-black text-uecg-text">{classroomLabel(c)}</td>
                {total && weakest ? (
                  <>
                    <td className={`px-4 py-3 text-sm font-black tabular-nums ${total.average < passingScore ? 'text-uecg-danger' : 'text-uecg-text'}`}>
                      {score(total.average)}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-uecg-text">
                      {total.failing === 0 ? <span className="text-uecg-gray">Nadie</span> : `${total.failing} de ${total.graded} estudiantes`}
                    </td>
                    <td className="px-4 py-3 text-xs text-uecg-text">
                      <button type="button" onClick={() => onOpen(weakest.assignmentId)} className="cursor-pointer text-left hover:underline">
                        {weakest.subject} <b className="tabular-nums">{score(weakest.average)}</b>
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 text-xs text-uecg-gray">Sin notas publicadas</td>
                    <td className="px-4 py-3" />
                    <td className="px-4 py-3" />
                  </>
                )}
                <td className="px-4 py-3 text-center">
                  <RowActions
                    name={classroomLabel(c)}
                    primary={[{ label: 'Ver materias', icon: <List className="w-4 h-4" />, onSelect: () => onSeeSubjects(c) }]}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
