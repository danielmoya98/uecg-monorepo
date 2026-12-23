import { sortRows, type TableSort } from '@/shared/lib/table-sort'
import { SortTh, SwissTableContainer } from '@/shared/ui'
import { fail, parallelRows, score, type ParallelRow } from '../lib/compare'
import type { ComparedCourse } from '../types/grade-comparison.types'

const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'
const SORT_COLUMNS = { subject: 'Materia', gap: 'Diferencia' }
const SORT_KEYS = { subject: (r: ParallelRow) => r.subject, gap: (r: ParallelRow) => r.gap }
const SHIFTS: Record<string, string> = { MANANA: 'mañana', TARDE: 'tarde', NOCHE: 'noche' }

interface Props {
  courses: ComparedCourse[]
  period: string
  passingScore: number
  sort: TableSort
  onOpen: (assignmentId: string) => void
}

/** Los paralelos de un mismo grado, lado a lado, materia por materia. */
export function ParallelsTable({ courses, period, passingScore, sort, onOpen }: Props) {
  // De entrada, primero donde más se separan los paralelos.
  const rows = sortRows(parallelRows(courses, period), sort.value || '-gap', SORT_KEYS)
  const name = (c: ComparedCourse) =>
    `Paralelo ${c.section}${courses.some((o) => o !== c && o.section === c.section) ? ` (${SHIFTS[c.shift] ?? c.shift})` : ''}`
  const tone = (average: number) => (average < passingScore ? 'text-uecg-danger' : 'text-uecg-text')

  return (
    <SwissTableContainer viewId="grade-comparison-parallels" sort={sort} sortColumns={SORT_COLUMNS}>
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead>
          <tr className="border-b border-uecg-line bg-uecg-surface">
            <SortTh sort={sort} column="subject" className={TH}>Materia</SortTh>
            {courses.map((c) => (
              <th key={c.id} scope="col" className={TH}>{name(c)}</th>
            ))}
            <SortTh sort={sort} column="gap" className={TH}>Diferencia</SortTh>
          </tr>
        </thead>
        <tbody className="divide-y divide-uecg-line">
          <tr className="bg-uecg-surface/60">
            <td className="px-4 py-3 text-xs font-black text-uecg-text">Todas las materias</td>
            {courses.map((c) => {
              const t = c.totals[period]
              return (
                <td key={c.id} className="px-4 py-3">
                  {t ? (
                    <>
                      <span className={`block text-sm font-black tabular-nums ${tone(t.average)}`}>{score(t.average)}</span>
                      <span className="text-caption text-uecg-gray">
                        {t.failing === 0 ? 'Nadie reprueba' : `${t.failing} de ${t.graded} con alguna reprobada`}
                      </span>
                    </>
                  ) : (
                    <span className="text-caption text-uecg-gray">Sin notas publicadas</span>
                  )}
                </td>
              )
            })}
            <td className="px-4 py-3" />
          </tr>
          {rows.map((r) => (
            <tr key={r.subjectId} className="transition-colors hover:bg-uecg-surface/60">
              <td className="px-4 py-3 text-xs font-black text-uecg-text">{r.subject}</td>
              {r.cells.map(({ assignmentId, stats }, i) => (
                <td key={courses[i].id} className="px-4 py-3">
                  {stats && assignmentId ? (
                    <button
                      type="button"
                      onClick={() => onOpen(assignmentId)}
                      aria-label={`Ver detalle de ${r.subject}, ${name(courses[i])}`}
                      className="cursor-pointer text-left hover:underline"
                    >
                      <span className={`block text-sm font-black tabular-nums ${tone(stats.average)}`}>{score(stats.average)}</span>
                      <span className="text-caption text-uecg-gray">
                        {fail(stats.failing)}
                        {stats.count < courses[i].students && ` · ${stats.count} de ${courses[i].students} notas`}
                      </span>
                    </button>
                  ) : (
                    <span className="text-caption text-uecg-gray">{assignmentId ? 'Sin notas publicadas' : 'No la lleva'}</span>
                  )}
                </td>
              ))}
              <td className="px-4 py-3 text-xs text-uecg-text">
                {r.gap === null ? (
                  <span className="text-uecg-gray">Sin comparar</span>
                ) : r.gap === 0 ? (
                  'Iguales'
                ) : (
                  <>
                    <b className="tabular-nums">{score(r.gap)}</b> {r.gap === 1 ? 'punto' : 'puntos'}
                    <span className="block text-caption text-uecg-gray">Más bajo: {name(courses[r.lowest!])}</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
