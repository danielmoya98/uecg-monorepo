import { BarChart3 } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { DrawerBody, DrawerShell } from '@/shared/ui'
import { QUALITATIVE_SCALE } from '@/shared/utils/qualitative-scale'
import { fail, periodLabel, score, students } from '../lib/compare'
import type { ComparedCourse, ComparedSubject } from '../types/grade-comparison.types'

interface Props {
  selected: { course: ComparedCourse; item: ComparedSubject } | null
  period: string
  periods: string[]
  passingScore: number
  onClose: () => void
}

/** Una materia de un curso: cómo se reparten las notas y cómo cambió entre trimestres. */
export function ComparisonDrawer({ selected, period, periods, passingScore, onClose }: Props) {
  const stats = selected?.item.stats[period]
  return (
    <DrawerShell
      isOpen={!!selected}
      onClose={onClose}
      title={selected?.item.subject}
      kicker={selected ? classroomLabel(selected.course) : undefined}
      icon={<BarChart3 className="w-5 h-5" />}
      maxWidth="max-w-[480px]"
    >
      {selected && (
        <DrawerBody className="flex flex-col gap-6">
          <p className="text-xs text-uecg-gray">Docente: <b className="text-uecg-text">{selected.item.teacher}</b></p>

          {stats && (
            <section aria-labelledby="distribution">
              <h3 id="distribution" className="label-swiss">Cómo se reparten · {periodLabel(period)}</h3>
              <ul className="flex flex-col gap-3">
                {QUALITATIVE_SCALE.map((b, i) => (
                  <li key={b.code}>
                    <div className="flex justify-between gap-3 text-xs text-uecg-text">
                      <span><b>{b.label}</b> <span className="text-uecg-gray">({b.min} a {b.max})</span></span>
                      <span className="tabular-nums">{students(stats.bands[i])}</span>
                    </div>
                    <div className="mt-1 h-2 bg-uecg-line/60" aria-hidden>
                      <div className="h-full bg-uecg-blue" style={{ width: `${(stats.bands[i] / stats.count) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-caption text-uecg-gray">
                Nota más baja {stats.min} y más alta {stats.max}. La mitad del curso está entre {stats.middle[0]} y {stats.middle[1]}.
                {stats.count < selected.course.students && ` Hay ${stats.count} notas de ${students(selected.course.students)}.`}
              </p>
            </section>
          )}

          <section aria-labelledby="evolution">
            <h3 id="evolution" className="label-swiss">Durante la gestión</h3>
            <ul className="divide-y divide-uecg-line border border-uecg-line bg-uecg-surface">
              {periods.map((p) => {
                const s = selected.item.stats[p]
                return (
                  <li key={p} className="flex items-center justify-between gap-3 px-3 py-2 text-xs text-uecg-text">
                    <span className={p === period ? 'font-black' : ''}>{periodLabel(p)}</span>
                    {s ? (
                      <span className="text-right">
                        <b className={`tabular-nums ${s.average < passingScore ? 'text-uecg-danger' : ''}`}>{score(s.average)}</b>
                        <span className="block text-caption text-uecg-gray">{fail(s.failing)}</span>
                      </span>
                    ) : (
                      <span className="text-uecg-gray">Sin notas publicadas</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </DrawerBody>
      )}
    </DrawerShell>
  )
}
