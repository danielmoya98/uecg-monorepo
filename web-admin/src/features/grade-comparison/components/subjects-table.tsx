import { Eye } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { sortRows, type TableSort } from '@/shared/lib/table-sort'
import { RowActions, SortTh, SwissEmptyState, SwissTableContainer } from '@/shared/ui'
import { score } from '../lib/compare'
import type { ComparedCourse, ComparedSubject, ScoreStats } from '../types/grade-comparison.types'

export interface SubjectRow {
  course: ComparedCourse
  item: ComparedSubject
  stats: ScoreStats
}

const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'
const SORT_COLUMNS = { subject: 'Materia', course: 'Curso', average: 'Promedio', failing: 'Reprueban', spread: 'Mitad central' }
const failingShare = (r: SubjectRow) => r.stats.failing / r.stats.count
const SORT_KEYS = {
  subject: (r: SubjectRow) => r.item.subject,
  course: (r: SubjectRow) => classroomLabel(r.course),
  average: (r: SubjectRow) => r.stats.average,
  failing: failingShare,
  spread: (r: SubjectRow) => r.stats.middle[1] - r.stats.middle[0],
}

interface Props {
  rows: SubjectRow[]
  passingScore: number
  sort: TableSort
  onOpen: (assignmentId: string) => void
  onClearFilters: () => void
}

/** Todos los cursos y materias en una lista, para encontrar dónde hace falta apoyo. */
export function SubjectsTable({ rows, passingScore, sort, onOpen, onClearFilters }: Props) {
  // De entrada, primero donde más reprueban.
  const sorted = sortRows(rows, sort.value || '-failing', SORT_KEYS)
  return (
    <SwissTableContainer viewId="grade-comparison-subjects" fixedColumns={['Materia']} sort={sort} sortColumns={SORT_COLUMNS}>
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead>
          <tr className="border-b border-uecg-line bg-uecg-surface">
            <SortTh sort={sort} column="subject" className={TH}>Materia</SortTh>
            <SortTh sort={sort} column="course" className={TH}>Curso</SortTh>
            <SortTh sort={sort} column="average" className={TH}>Promedio</SortTh>
            <SortTh sort={sort} column="failing" className={TH}>Reprueban</SortTh>
            <SortTh sort={sort} column="spread" className={TH}>La mitad del curso</SortTh>
            <th scope="col" className={`${TH} w-24 text-center`}>Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-uecg-line">
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={6} className="p-0">
                <SwissEmptyState variant="no-results" onClearFilters={onClearFilters} />
              </td>
            </tr>
          ) : (
            sorted.map(({ course, item, stats }) => (
              <tr key={item.assignmentId} className="transition-colors hover:bg-uecg-surface/60">
                <td className="px-4 py-3 text-xs font-black text-uecg-text">{item.subject}</td>
                <td className="px-4 py-3 text-xs text-uecg-text">{classroomLabel(course)}</td>
                <td className={`px-4 py-3 text-sm font-black tabular-nums ${stats.average < passingScore ? 'text-uecg-danger' : 'text-uecg-text'}`}>
                  {score(stats.average)}
                </td>
                <td className="px-4 py-3 text-xs tabular-nums text-uecg-text">
                  {stats.failing === 0 ? <span className="text-uecg-gray">Nadie</span> : `${stats.failing} de ${stats.count}`}
                </td>
                <td className="px-4 py-3 text-xs tabular-nums text-uecg-text">entre {stats.middle[0]} y {stats.middle[1]}</td>
                <td className="px-4 py-3 text-center">
                  <RowActions
                    name={`${item.subject}, ${classroomLabel(course)}`}
                    primary={[{ label: 'Ver detalle', icon: <Eye className="w-4 h-4" />, onSelect: () => onOpen(item.assignmentId) }]}
                  />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
