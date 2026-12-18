import { Link, useRouteContext } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  DoorOpen,
  FileCheck2,
  Gavel,
  ShieldAlert,
  UserMinus,
  UserX,
  Users,
} from 'lucide-react'
import { Skeleton, AnimatedNumber, MetricValue } from '@/shared/ui'
import { useRegencyStats } from '../hooks/use-dashboard-stats'
import type { RegencyStats, RegencyStudent } from '../types/dashboard.types'

const GRADE: Record<string, string> = {
  PRIMERO: '1°',
  SEGUNDO: '2°',
  TERCERO: '3°',
  CUARTO: '4°',
  QUINTO: '5°',
  SEXTO: '6°',
}
const LEVEL: Record<string, string> = { INICIAL: 'Inicial', PRIMARIA: 'Prim.', SECUNDARIA: 'Sec.' }

const roomLabel = (c: RegencyStudent['classroom']) =>
  c ? `${GRADE[c.grade] ?? c.grade} "${c.section}" ${LEVEL[c.level] ?? c.level}` : 'Sin curso'

const AMBER = 'text-amber-800 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/10 dark:border-amber-500/40'
const ROSE = 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-500/10 dark:border-rose-500/40'

/** "1 falta" / "3 faltas". */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const FAULT: Record<string, { label: string; tone: string }> = {
  LEVE: { label: 'Leve', tone: AMBER },
  GRAVE: { label: 'Grave', tone: 'text-orange-800 bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-500/10 dark:border-orange-500/40' },
  MUY_GRAVE: { label: 'Muy grave', tone: ROSE },
}

const CITATION_STATUS: Record<string, string> = {
  PENDING: 'Por notificar',
  NOTIFIED: 'Notificada',
  CONFIRMED_BY_PARENT: 'Confirmada',
}

const card = 'border border-uecg-line bg-uecg-card'
const cardTitle =
  'px-5 py-3 border-b border-uecg-line bg-gray-50/60 dark:bg-white/5 text-caption font-black uppercase tracking-widest text-uecg-dark dark:text-uecg-text'
const emptyText = 'px-5 py-6 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray'

function Tile({
  label,
  value,
  hint,
  icon,
  alert = false,
}: {
  label: string
  value: React.ReactNode
  hint: string
  icon: React.ReactNode
  alert?: boolean
}) {
  return (
    <div className="flex flex-col h-28 sm:h-32 p-4 sm:p-5 border-uecg-line border-b border-r">
      <div className="flex justify-between items-start gap-2">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray leading-tight">{label}</span>
        {icon}
      </div>
      <div className="mt-auto">
        <span
          className={`text-3xl sm:text-4xl font-black tracking-tighter block leading-none tabular-nums ${
            alert ? 'text-rose-600' : 'text-uecg-blue'
          }`}
        >
          <MetricValue value={value} />
        </span>
        <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-1 block">{hint}</span>
      </div>
    </div>
  )
}

function StudentLine({ s, meta }: { s: RegencyStudent; meta?: React.ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-bold text-uecg-text">{s.name}</span>
      <span className="block text-xs text-uecg-secondary">
        {roomLabel(s.classroom)}
        {meta}
      </span>
    </span>
  )
}

type Pending = { key: string; label: string; hint: string; count: number; to: '/discipline' | '/attendance'; ok: boolean; icon: React.ReactNode }

function pendingItems(s: RegencyStats, can: (a: string, b: string) => boolean): Pending[] {
  const discipline = can('read:all', 'Discipline') || can('manage:all', 'Discipline')
  const attendance = can('manage:all', 'Attendance')
  return [
    {
      key: 'overdue',
      label: 'Citaciones vencidas sin cerrar',
      hint: 'Ya pasó la fecha: registra si el padre asistió o no.',
      count: s.pending.overdueCitations,
      to: '/discipline' as const,
      ok: discipline,
      icon: <CalendarClock className="w-4 h-4" aria-hidden="true" />,
    },
    {
      key: 'justifications',
      label: 'Licencias por revisar',
      hint: 'Pedidas por los padres; aprobarlas justifica las faltas.',
      count: s.pending.justifications,
      to: '/attendance' as const,
      ok: attendance,
      icon: <FileCheck2 className="w-4 h-4" aria-hidden="true" />,
    },
    {
      key: 'sanctions',
      label: 'Sanciones en curso',
      hint: 'Márcalas como cumplidas cuando terminen.',
      count: s.pending.activeSanctions,
      to: '/discipline' as const,
      ok: discipline,
      icon: <Gavel className="w-4 h-4" aria-hidden="true" />,
    },
  ].filter((p) => p.count > 0)
}

/**
 * Panel de regencia: cómo va la asistencia hoy (y quién se fugó), lo que hay
 * por atender, las próximas citaciones a padres, los estudiantes que más faltan
 * o llegan tarde y las últimas faltas disciplinarias de la gestión activa.
 */
export default function RegencyDashboard() {
  const { can } = useRouteContext({ from: '/_authenticated' })
  const { data: s, isLoading } = useRegencyStats()

  const quick = [
    { to: '/attendance' as const, label: 'Asistencia y salidas', icon: CalendarCheck, ok: can('read:all', 'Attendance') },
    { to: '/discipline' as const, label: 'Kárdex y citaciones', icon: ShieldAlert, ok: can('read:all', 'Discipline') },
    { to: '/students' as const, label: 'Estudiantes', icon: Users, ok: can('read:all', 'Student') },
  ].filter((q) => q.ok)

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    )
  }

  if (!s) {
    return (
      <p className={`${card} px-5 py-8 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray`}>
        No hay una gestión escolar activa
      </p>
    )
  }

  const a = s.today.attendance
  const pending = pendingItems(s, can)
  const faultsTotal = s.discipline.leve + s.discipline.grave + s.discipline.muyGrave

  return (
    <section aria-labelledby="regency-title" className="flex flex-col gap-6">
      <div className="border-b border-uecg-line pb-2">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-blue">
          Regencia · Gestión {s.academicYear.year}
        </span>
        <h2 id="regency-title" className="text-2xl mt-1 font-black tracking-tighter uppercase text-uecg-text">
          Asistencia y convivencia
        </h2>
      </div>

      {quick.length > 0 && (
        <nav aria-label="Accesos rápidos" className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="flex items-center gap-2 px-3 py-2 border border-uecg-line bg-uecg-card text-micro font-black uppercase tracking-widest text-uecg-text hover:border-uecg-blue hover:text-uecg-blue transition-colors"
            >
              <q.icon className="w-4 h-4" aria-hidden="true" /> {q.label}
            </Link>
          ))}
        </nav>
      )}

      {/* Hoy */}
      <div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 border-l border-t border-uecg-line bg-uecg-card">
          <Tile
            label="Asistencia hoy"
            value={a.rate === null ? '—' : <AnimatedNumber value={a.rate} suffix="%" />}
            hint={a.total ? `${a.present + a.late} de ${a.total}` : 'Sin registros'}
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
          />
          <Tile label="Atrasos" value={a.late} hint="Llegaron tarde" icon={<Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />} />
          <Tile label="Faltas" value={a.absent} hint="Todo el día" icon={<UserX className="w-4 h-4 text-rose-600" aria-hidden="true" />} />
          <Tile
            label="Fugas"
            value={a.escapes}
            hint="Vinieron y se fueron"
            alert={a.escapes > 0}
            icon={<AlertTriangle className="w-4 h-4 text-rose-600" aria-hidden="true" />}
          />
          <Tile label="Con licencia" value={a.excused} hint="Justificados" icon={<FileCheck2 className="w-4 h-4 text-uecg-blue" aria-hidden="true" />} />
          <Tile label="Salidas" value={s.today.departures} hint="Registradas hoy" icon={<DoorOpen className="w-4 h-4 text-uecg-blue" aria-hidden="true" />} />
        </div>
        {a.total === 0 && (
          <p className="mt-2 text-xs text-uecg-secondary">
            Todavía no hay asistencia tomada hoy: los números se llenan a medida que los docentes pasan lista.
          </p>
        )}
      </div>

      {s.today.escapes.length > 0 && (
        <div role="alert" className="border border-rose-300 bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/40">
          <h3 className="flex items-center gap-2 px-5 py-3 border-b border-rose-200 dark:border-rose-500/30 text-caption font-black uppercase tracking-widest text-rose-700 dark:text-rose-300">
            <UserMinus className="w-4 h-4" aria-hidden="true" /> Posibles fugas hoy
          </h3>
          <p className="px-5 pt-3 text-xs text-rose-800 dark:text-rose-200">
            Estuvieron en las primeras horas y figuran ausentes después. Verifica dónde están.
          </p>
          <ul className="px-5 py-3 flex flex-wrap gap-2">
            {s.today.escapes.map((e) => (
              <li
                key={e.id}
                className="border border-rose-200 dark:border-rose-500/40 bg-uecg-card px-3 py-1.5 text-sm font-bold text-uecg-text"
              >
                {e.name} <span className="font-normal text-uecg-secondary">· {roomLabel(e.classroom)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Por atender */}
      <div className={card}>
        <h3 className={cardTitle}>Por atender</h3>
        {pending.length === 0 ? (
          <p className="flex items-center gap-2 px-5 py-5 text-sm font-bold text-emerald-700">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Todo al día: no hay pendientes de regencia.
          </p>
        ) : (
          <ul className="divide-y divide-uecg-line">
            {pending.map((p) => {
              const body = (
                <>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-uecg-line text-uecg-blue">{p.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-uecg-text">{p.label}</span>
                    <span className="block text-xs text-uecg-secondary">{p.hint}</span>
                  </span>
                  <span className="text-2xl font-black tabular-nums text-uecg-blue"><MetricValue value={p.count} /></span>
                  {p.ok && <ArrowRight className="w-4 h-4 text-uecg-gray" aria-hidden="true" />}
                </>
              )
              return (
                <li key={p.key}>
                  {p.ok ? (
                    <Link to={p.to} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Citaciones */}
        <div className={card}>
          <div className="flex items-baseline justify-between gap-3 px-5 py-3 border-b border-uecg-line bg-gray-50/60 dark:bg-white/5">
            <h3 className="text-caption font-black uppercase tracking-widest text-uecg-dark dark:text-uecg-text">Próximas citaciones</h3>
            <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{s.pending.openCitations} abiertas</span>
          </div>
          {s.citations.length === 0 ? (
            <p className={emptyText}>No hay citaciones agendadas</p>
          ) : (
            <ul className="divide-y divide-uecg-line">
              {s.citations.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="w-14 shrink-0 text-center">
                    <span className="block text-lg font-black leading-none text-uecg-blue tabular-nums">
                      {new Date(c.scheduledDate).toLocaleDateString('es-BO', { day: 'numeric' })}
                    </span>
                    <span className="block text-micro font-bold uppercase tracking-widest text-uecg-gray">
                      {new Date(c.scheduledDate).toLocaleDateString('es-BO', { month: 'short' })}
                    </span>
                  </span>
                  <StudentLine
                    s={c.student}
                    meta={` · ${new Date(c.scheduledDate).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })} · ${c.title}`}
                  />
                  <span className="shrink-0 border border-uecg-line px-2 py-0.5 text-micro font-black uppercase tracking-wider text-uecg-secondary">
                    {CITATION_STATUS[c.status] ?? c.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Estudiantes a seguir */}
        <div className={card}>
          <div className="flex items-baseline justify-between gap-3 px-5 py-3 border-b border-uecg-line bg-gray-50/60 dark:bg-white/5">
            <h3 className="text-caption font-black uppercase tracking-widest text-uecg-dark dark:text-uecg-text">Estudiantes a seguir</h3>
            <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray">Últimos 30 días</span>
          </div>
          {s.watchlist.length === 0 ? (
            <p className={emptyText}>Sin faltas ni atrasos en el último mes</p>
          ) : (
            <ul className="divide-y divide-uecg-line">
              {s.watchlist.map((w) => (
                <li key={w.id} className="flex items-center gap-3 px-5 py-2.5">
                  <StudentLine s={w} />
                  <span className="shrink-0 flex gap-1.5 text-micro font-black uppercase tracking-wider">
                    {w.absentPeriods > 0 && (
                      <span className={`border px-2 py-0.5 ${ROSE}`}>
                        {plural(w.absentPeriods, 'falta', 'faltas')}
                      </span>
                    )}
                    {w.latePeriods > 0 && (
                      <span className={`border px-2 py-0.5 ${AMBER}`}>
                        {plural(w.latePeriods, 'atraso', 'atrasos')}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="px-5 py-2 border-t border-uecg-line text-micro text-uecg-gray">Contado por horas de clase.</p>
        </div>
      </div>

      {/* Convivencia */}
      <div className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-3 border-b border-uecg-line bg-gray-50/60 dark:bg-white/5">
          <h3 className="text-caption font-black uppercase tracking-widest text-uecg-dark dark:text-uecg-text">Faltas disciplinarias de la gestión</h3>
          <span className="flex flex-wrap gap-1.5 text-micro font-black uppercase tracking-wider">
            <span className={`border px-2 py-0.5 ${FAULT.LEVE.tone}`}>{plural(s.discipline.leve, 'leve', 'leves')}</span>
            <span className={`border px-2 py-0.5 ${FAULT.GRAVE.tone}`}>{plural(s.discipline.grave, 'grave', 'graves')}</span>
            <span className={`border px-2 py-0.5 ${FAULT.MUY_GRAVE.tone}`}>{plural(s.discipline.muyGrave, 'muy grave', 'muy graves')}</span>
            {s.discipline.repeatOffenders > 0 && (
              <span className="border border-uecg-line px-2 py-0.5 text-uecg-secondary">
                {plural(s.discipline.repeatOffenders, 'reincidente', 'reincidentes')}
              </span>
            )}
          </span>
        </div>
        {faultsTotal === 0 ? (
          <p className={emptyText}>Sin faltas registradas en esta gestión</p>
        ) : (
          <ul className="divide-y divide-uecg-line">
            {s.discipline.recent.map((f) => {
              const t = FAULT[f.faultType] ?? FAULT.LEVE
              return (
                <li key={f.id} className="flex items-center gap-3 px-5 py-2.5">
                  <StudentLine
                    s={f.student}
                    meta={` · ${new Date(f.incidentDate).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })} · ${f.title}`}
                  />
                  <span className={`shrink-0 border px-2 py-0.5 text-micro font-black uppercase tracking-wider ${t.tone}`}>{t.label}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
