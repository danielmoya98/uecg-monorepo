import { Palmtree, Users, TrendingUp, TrendingDown, ClipboardCheck, BookOpen } from 'lucide-react'
import { Skeleton, AnimatedNumber, MetricValue, SwissTableContainer } from '@/shared/ui'
import type { TeacherLoadItem, TeacherYearSummary } from '../types/dashboard.types'

interface Props {
  summary: TeacherYearSummary | null
  isLoading: boolean
  /** Vacaciones: no hay clases hasta que empiece la gestión que viene. */
  vacation?: boolean
  upcomingYear?: { year: number; startDate: string } | null
  nextYearLoad?: TeacherLoadItem[]
}

/** "2027-02-01T00:00:00.000Z" → "1 de febrero" (la fecha es de calendario, sin hora). */
function dayMonth(iso: string) {
  return new Date(iso).toLocaleDateString('es-BO', { day: 'numeric', month: 'long', timeZone: 'UTC' })
}

function Tile({ label, value, hint, icon }: { label: string; value: React.ReactNode; hint: string; icon: React.ReactNode }) {
  return (
    <div className="flex flex-col h-32 p-5 border-uecg-line border-b sm:border-r">
      <div className="flex justify-between items-start">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray leading-tight">{label}</span>
        {icon}
      </div>
      <div className="mt-auto">
        <span className="text-4xl font-black text-uecg-blue tracking-tighter block leading-none tabular-nums"><MetricValue value={value} /></span>
        <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-1 block">{hint}</span>
      </div>
    </div>
  )
}

/**
 * Panel del docente fuera de clases: resultado de una gestión (estudiantes,
 * promedio y aprobados por materia, promovidos y asistencia). En vacaciones,
 * además, el aviso de cuándo empieza la gestión que viene y su carga asignada.
 */
export default function TeacherYearView({ summary, isLoading, vacation, upcomingYear, nextYearLoad = [] }: Props) {
  const y = summary?.year.year
  return (
    <section aria-labelledby="teacher-year-title" className="flex flex-col gap-6">
      <div className="border-b border-uecg-line pb-2 mt-4">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-blue">
          {vacation ? 'Vacaciones' : 'Gestión cerrada'}
        </span>
        <h2 id="teacher-year-title" className="text-2xl mt-1 font-black tracking-tighter uppercase text-uecg-text">
          {y ? `Resultado de la gestión ${y}` : 'Panel Docente'}
        </h2>
      </div>

      {vacation && (
        <div role="status" className="flex items-start gap-3 border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
          <Palmtree className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm font-bold">
            {upcomingYear
              ? `Vacaciones · la gestión ${upcomingYear.year} empieza el ${dayMonth(upcomingYear.startDate)}`
              : 'Vacaciones · no hay clases programadas'}
            <span className="block text-xs font-medium text-emerald-800 mt-0.5">
              No hay agenda ni asistencia pendiente hasta el inicio de clases.
            </span>
          </p>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : !summary ? (
        <p className="border border-uecg-line bg-white px-5 py-8 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray">
          Sin datos de la gestión
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border-l border-t border-uecg-line bg-white">
            <Tile
              label="Estudiantes"
              value={summary.studentsCount}
              hint="En tus cursos"
              icon={<Users className="text-uecg-blue w-4 h-4" aria-hidden="true" />}
            />
            <Tile
              label="Promovidos"
              value={summary.outcomes.promoted + summary.outcomes.graduated}
              hint={summary.outcomes.graduated ? `${summary.outcomes.graduated} egresados` : 'Pasan de curso'}
              icon={<TrendingUp className="text-emerald-600 w-4 h-4" aria-hidden="true" />}
            />
            <Tile
              label="Retenidos"
              value={summary.outcomes.retained}
              hint={summary.outcomes.pending ? `${summary.outcomes.pending} sin definir` : 'Repiten el curso'}
              icon={<TrendingDown className="text-rose-600 w-4 h-4" aria-hidden="true" />}
            />
            <Tile
              label="Asistencia"
              value={summary.attendance.rate == null ? '—' : <AnimatedNumber value={summary.attendance.rate} suffix="%" />}
              hint={`${summary.attendance.absent} faltas · ${summary.attendance.late} atrasos`}
              icon={<ClipboardCheck className="text-uecg-blue w-4 h-4" aria-hidden="true" />}
            />
          </div>

          <div className="border border-uecg-line bg-white">
            <h3 className="px-5 py-3 border-b border-uecg-line bg-gray-50/60 text-caption font-black uppercase tracking-widest text-uecg-dark">
              Por materia y curso
            </h3>
            {summary.courses.length === 0 ? (
              <p className="px-5 py-6 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray">
                No tuviste materias asignadas
              </p>
            ) : (
              <SwissTableContainer flush>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-micro font-black uppercase tracking-widest text-uecg-gray border-b border-uecg-line">
                      <th className="px-5 py-2">Materia</th>
                      <th className="px-3 py-2">Curso</th>
                      <th className="px-3 py-2 text-right">Est.</th>
                      <th className="px-3 py-2 text-right">Promedio</th>
                      <th className="px-3 py-2 text-right">Aprobados</th>
                      <th className="px-5 py-2 text-right">Reprobados</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-uecg-line">
                    {summary.courses.map((c) => (
                      <tr key={c.assignmentId}>
                        <td className="px-5 py-2 font-bold text-uecg-text">{c.subject}</td>
                        <td className="px-3 py-2 text-uecg-secondary whitespace-nowrap">{c.group}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{c.students}</td>
                        <td className={`px-3 py-2 text-right tabular-nums font-black ${c.average != null && c.average < 51 ? 'text-rose-600' : 'text-uecg-blue'}`}>
                          {c.average ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{c.approved}</td>
                        <td className={`px-5 py-2 text-right tabular-nums ${c.failed ? 'text-rose-600 font-bold' : 'text-uecg-gray'}`}>{c.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SwissTableContainer>
            )}
          </div>
        </>
      )}

      {vacation && upcomingYear && nextYearLoad.length > 0 && (
        <div className="border border-uecg-line bg-white">
          <h3 className="flex items-center gap-2 px-5 py-3 border-b border-uecg-line bg-gray-50/60 text-caption font-black uppercase tracking-widest text-uecg-dark">
            <BookOpen className="w-4 h-4 text-uecg-blue" aria-hidden="true" /> Tu carga {upcomingYear.year}
          </h3>
          <ul className="divide-y divide-uecg-line">
            {nextYearLoad.map((l, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <span className="font-bold text-uecg-text">{l.subject}</span>
                <span className="text-uecg-secondary whitespace-nowrap">{l.group}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
