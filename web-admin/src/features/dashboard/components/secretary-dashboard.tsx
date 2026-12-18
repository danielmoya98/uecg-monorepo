import { Link, useRouteContext } from '@tanstack/react-router'
import {
  ClipboardCheck,
  FileWarning,
  Hourglass,
  RefreshCcw,
  UserPlus,
  UserX,
  Users,
  CheckCircle2,
  IdCard,
  GraduationCap,
  ArrowRight,
} from 'lucide-react'
import { Skeleton, AnimatedNumber, MetricValue } from '@/shared/ui'
import { useWorkingYear } from '@/features/academic-years'
import { useSecretaryStats } from '../hooks/use-dashboard-stats'
import { pendingItems, type PendingKey } from '../lib/secretary-pending'

const GRADE: Record<string, string> = {
  PRIMERO: '1°',
  SEGUNDO: '2°',
  TERCERO: '3°',
  CUARTO: '4°',
  QUINTO: '5°',
  SEXTO: '6°',
}
const LEVEL: Record<string, string> = { INICIAL: 'Inicial', PRIMARIA: 'Primaria', SECUNDARIA: 'Secundaria' }
const STATUS: Record<string, { label: string; tone: string }> = {
  INSCRITO: { label: 'Inscrito', tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  REVISION_SIE: { label: 'Revisión SIE', tone: 'text-amber-800 bg-amber-50 border-amber-200' },
  OBSERVADO: { label: 'Observado', tone: 'text-rose-700 bg-rose-50 border-rose-200' },
  RETIRADO: { label: 'Retirado', tone: 'text-uecg-gray bg-gray-50 border-uecg-line' },
  TRASLADO: { label: 'Traslado', tone: 'text-uecg-gray bg-gray-50 border-uecg-line' },
  RECHAZADO: { label: 'Rechazado', tone: 'text-uecg-gray bg-gray-50 border-uecg-line' },
}

const roomLabel = (c: { grade: string; section: string; level: string }) =>
  `${GRADE[c.grade] ?? c.grade} "${c.section}" ${LEVEL[c.level] ?? c.level}`

function Tile({ label, value, hint, icon }: { label: string; value: number; hint: string; icon: React.ReactNode }) {
  return (
    <div className="flex flex-col h-28 sm:h-32 p-4 sm:p-5 border-uecg-line border-b border-r">
      <div className="flex justify-between items-start gap-2">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray leading-tight">{label}</span>
        {icon}
      </div>
      <div className="mt-auto">
        <span className="text-3xl sm:text-4xl font-black text-uecg-blue tracking-tighter block leading-none tabular-nums"><AnimatedNumber value={value} /></span>
        <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-1 block">{hint}</span>
      </div>
    </div>
  )
}

/**
 * Panel de secretaría: lo que importa a la ventanilla en la gestión de trabajo
 * (inscripciones, trámites por atender, cupos y últimas inscripciones). Cada
 * acceso aparece solo si el rol tiene el permiso de esa pantalla.
 */
export default function SecretaryDashboard() {
  const { can } = useRouteContext({ from: '/_authenticated' })
  const working = useWorkingYear()
  const yearId = working.data?.id
  const { data: s, isLoading } = useSecretaryStats(yearId, { enabled: !working.isLoading })

  const canEnrollments = can('read:all', 'Enrollment')
  const quick = [
    { to: '/enrollments' as const, label: 'Nueva inscripción', icon: UserPlus, ok: can('write:any', 'Enrollment') },
    { to: '/students' as const, label: 'Población escolar', icon: Users, ok: can('read:all', 'Student') },
    { to: '/identity' as const, label: 'Carnets con QR', icon: IdCard, ok: can('create:any', 'Identity') },
    { to: '/grades' as const, label: 'Sábanas de notas', icon: GraduationCap, ok: can('read:all', 'Grade') },
  ].filter((q) => q.ok)

  if (isLoading || working.isLoading) {
    return (
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    )
  }

  if (!s) {
    return (
      <p className="border border-uecg-line bg-white px-5 py-8 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray">
        Todavía no hay una gestión escolar creada
      </p>
    )
  }

  const pending = pendingItems(s, can)
  const icons: Record<PendingKey, React.ReactNode> = {
    updates: <RefreshCcw className="w-4 h-4" aria-hidden="true" />,
    observed: <FileWarning className="w-4 h-4" aria-hidden="true" />,
    rude: <ClipboardCheck className="w-4 h-4" aria-hidden="true" />,
    guardian: <UserX className="w-4 h-4" aria-hidden="true" />,
  }
  const yearStatus = s.academicYear.status === 'ACTIVE' ? 'activa' : s.academicYear.status === 'PLANNING' ? 'en planificación' : 'cerrada'

  return (
    <section aria-labelledby="secretary-title" className="flex flex-col gap-6">
      <div className="border-b border-uecg-line pb-2">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-blue">
          Secretaría · Gestión {s.academicYear.year} ({yearStatus})
        </span>
        <h2 id="secretary-title" className="text-2xl mt-1 font-black tracking-tighter uppercase text-uecg-text">
          Ventanilla de inscripciones
        </h2>
      </div>

      {quick.length > 0 && (
        <nav aria-label="Accesos rápidos" className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="flex items-center gap-2 px-3 py-2 border border-uecg-line bg-white text-micro font-black uppercase tracking-widest text-uecg-text hover:border-uecg-blue hover:text-uecg-blue transition-colors"
            >
              <q.icon className="w-4 h-4" aria-hidden="true" /> {q.label}
            </Link>
          ))}
        </nav>
      )}

      {canEnrollments && (
        <div className="grid grid-cols-2 xl:grid-cols-4 border-l border-t border-uecg-line bg-white">
          <Tile label="Inscritos" value={s.enrollments.inscribed} hint="Confirmados" icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />} />
          <Tile label="Revisión SIE" value={s.enrollments.inReview} hint="Esperan al SIE" icon={<Hourglass className="w-4 h-4 text-amber-600" aria-hidden="true" />} />
          <Tile label="Observados" value={s.enrollments.observed} hint="Por corregir" icon={<FileWarning className="w-4 h-4 text-rose-600" aria-hidden="true" />} />
          <Tile label="Esta semana" value={s.enrollments.newThisWeek} hint="Nuevas inscripciones" icon={<UserPlus className="w-4 h-4 text-uecg-blue" aria-hidden="true" />} />
        </div>
      )}

      <div className="border border-uecg-line bg-white">
        <h3 className="px-5 py-3 border-b border-uecg-line bg-gray-50/60 text-caption font-black uppercase tracking-widest text-uecg-dark">
          Por atender
        </h3>
        {pending.length === 0 ? (
          <p className="flex items-center gap-2 px-5 py-5 text-sm font-bold text-emerald-700">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Todo al día: no hay trámites pendientes.
          </p>
        ) : (
          <ul className="divide-y divide-uecg-line">
            {pending.map((p) => {
              const body = (
                <>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-uecg-line text-uecg-blue">{icons[p.key]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-uecg-text">{p.label}</span>
                    <span className="block text-xs text-uecg-secondary">{p.hint}</span>
                  </span>
                  <span className="text-2xl font-black tabular-nums text-uecg-blue"><MetricValue value={p.count} /></span>
                  {p.allowed && <ArrowRight className="w-4 h-4 text-uecg-gray" aria-hidden="true" />}
                </>
              )
              return (
                <li key={p.key}>
                  {p.allowed ? (
                    <Link to={p.to} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 transition-colors">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-4 px-5 py-3">{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {canEnrollments && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-uecg-line bg-white">
            <div className="flex items-baseline justify-between gap-3 px-5 py-3 border-b border-uecg-line bg-gray-50/60">
              <h3 className="text-caption font-black uppercase tracking-widest text-uecg-dark">Cupos por curso</h3>
              <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                {s.seats.free} libres{s.seats.fullClassrooms ? ` · ${s.seats.fullClassrooms} llenos` : ''}
              </span>
            </div>
            {s.seats.classrooms.length === 0 ? (
              <p className="px-5 py-6 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray">
                La gestión aún no tiene cursos
              </p>
            ) : (
              <ul className="divide-y divide-uecg-line max-h-80 overflow-y-auto custom-scrollbar">
                {s.seats.classrooms.map((c) => {
                  const pct = c.capacity ? Math.min(100, Math.round((c.enrolled / c.capacity) * 100)) : 0
                  const full = c.capacity > 0 && c.enrolled >= c.capacity
                  return (
                    <li key={c.id} className="px-5 py-2.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-bold text-uecg-text">{roomLabel(c)}</span>
                        <span className={`tabular-nums text-xs font-bold ${full ? 'text-rose-600' : 'text-uecg-secondary'}`}>
                          {c.enrolled}/{c.capacity}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 bg-gray-100" aria-hidden="true">
                        <div className={`h-full ${full ? 'bg-rose-500' : pct >= 85 ? 'bg-amber-500' : 'bg-uecg-blue'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="border border-uecg-line bg-white">
            <h3 className="px-5 py-3 border-b border-uecg-line bg-gray-50/60 text-caption font-black uppercase tracking-widest text-uecg-dark">
              Últimas inscripciones
            </h3>
            {s.recent.length === 0 ? (
              <p className="px-5 py-6 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray">
                Aún no hay inscripciones en esta gestión
              </p>
            ) : (
              <ul className="divide-y divide-uecg-line">
                {s.recent.map((e) => {
                  const st = STATUS[e.status] ?? { label: e.status, tone: 'text-uecg-gray bg-gray-50 border-uecg-line' }
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-uecg-text">{e.studentName}</span>
                        <span className="block text-xs text-uecg-secondary">
                          {roomLabel(e.classroom)} · {new Date(e.date).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })}
                        </span>
                      </span>
                      <span className={`shrink-0 border px-2 py-0.5 text-micro font-black uppercase tracking-wider ${st.tone}`}>{st.label}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
