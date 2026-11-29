import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CalendarOff, CheckCircle, Clock, DoorOpen, UserX, Users } from 'lucide-react'
import { AttendanceService } from '../api/attendance.service'
import { Spinner, Button } from '@/shared/ui'

interface KpiProps {
  label: string
  value: number | string
  hint: string
  tone: 'neutral' | 'ok' | 'warn' | 'bad'
  icon: React.ComponentType<{ className?: string }>
}

const TONES: Record<KpiProps['tone'], string> = {
  neutral: 'border-l-uecg-dark',
  ok: 'border-l-green-500',
  warn: 'border-l-yellow-500',
  bad: 'border-l-red-500',
}

const Kpi = ({ label, value, hint, tone, icon: Icon }: KpiProps) => (
  <div className={`bg-white dark:bg-uecg-card border border-uecg-line border-l-4 ${TONES[tone]} p-5 shadow-sm`}>
    <div className="flex items-start justify-between">
      <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">{label}</span>
      <Icon className="w-4 h-4 text-uecg-gray" />
    </div>
    <p className="mt-3 text-4xl font-black tracking-tighter text-uecg-dark dark:text-white leading-none">
      {value}
    </p>
    <p className="mt-2 text-micro font-bold uppercase tracking-widest text-uecg-gray">{hint}</p>
  </div>
)

const Panel = ({
  title,
  count,
  children,
}: {
  title: string
  count?: number
  children: React.ReactNode
}) => (
  <section className="bg-white dark:bg-uecg-card border border-uecg-line shadow-sm">
    <header className="flex items-center justify-between px-5 py-3 border-b border-uecg-line bg-gray-50 dark:bg-uecg-card">
      <h3 className="text-caption font-black uppercase tracking-widest text-uecg-dark dark:text-white">
        {title}
      </h3>
      {count !== undefined && (
        <span className="text-micro font-black px-2 py-0.5 bg-gray-200 text-uecg-dark">{count}</span>
      )}
    </header>
    {children}
  </section>
)

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="p-5 text-micro text-center font-bold uppercase tracking-widest text-uecg-gray select-none">
    {children}
  </p>
)

interface TodayOverviewProps {
  /** Abre el monitor del curso indicado. */
  onOpenClassroom?: (classroomId: string) => void
}

export const TodayOverview = ({ onOpenClassroom }: TodayOverviewProps) => {
  const { data, isLoading, isError, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['attendance_today_summary'],
    queryFn: AttendanceService.getTodaySummary,
    refetchInterval: 60_000,
  })

  if (isLoading) {
    return (
      <div className="p-16 flex justify-center">
        <Spinner size="lg" className="text-uecg-gray" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="p-10 text-center border border-dashed border-uecg-line bg-white">
        <p className="text-caption font-black uppercase tracking-widest text-red-600">
          No se pudo cargar el resumen del día.
        </p>
        <Button variant="secondary"
          onClick={() => refetch()} className="mt-4"
        >
          Reintentar
        </Button>
      </div>
    )
  }

  if (data.noActiveYear || data.nonSchoolDay) {
    return (
      <div className="p-16 text-center border-2 border-dashed border-uecg-line bg-white flex flex-col items-center gap-3">
        <CalendarOff className="w-12 h-12 text-uecg-gray opacity-40" />
        <h3 className="text-sm font-black uppercase tracking-widest text-uecg-dark">
          {data.noActiveYear ? 'No hay una gestión activa' : 'Hoy no hay clases'}
        </h3>
        {data.reason && (
          <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{data.reason}</p>
        )}
      </div>
    )
  }

  const s = data.students!
  const p = data.periods!
  const unregistered = data.unregistered ?? []
  const escapes = data.escapes ?? []
  const classrooms = data.classrooms ?? []
  const updated = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })
    : ''

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
          Resumen de hoy · se actualiza cada minuto {updated && `· última lectura ${updated}`}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="text-micro font-black uppercase tracking-widest text-uecg-blue hover:underline cursor-pointer"
        >
          Actualizar
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Presentes" value={s.fullyPresent} hint={`de ${s.students} estudiantes`} tone="ok" icon={CheckCircle} />
        <Kpi label="Faltas del día" value={s.absentDay} hint="ausentes en todos los periodos" tone="bad" icon={UserX} />
        <Kpi label="Atrasos" value={s.late} hint="en su primer periodo" tone="warn" icon={Clock} />
        <Kpi label="Fugas" value={s.escapes} hint="presente y luego ausente" tone="bad" icon={DoorOpen} />
        <Kpi label="Faltas parciales" value={s.partialAbsence} hint="ausentes en algún periodo" tone="warn" icon={AlertTriangle} />
        <Kpi label="Justificados" value={s.justified} hint="con licencia" tone="neutral" icon={Users} />
        <Kpi label="Periodos registrados" value={`${p.registered}/${p.total}`} hint={`${p.ended} ya terminaron`} tone="neutral" icon={CheckCircle} />
        <Kpi
          label="Sin registrar"
          value={p.unregisteredCount}
          hint="terminaron sin pasar lista"
          tone={p.unregisteredCount > 0 ? 'bad' : 'ok'}
          icon={AlertTriangle}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Periodos sin registrar" count={p.unregisteredCount}>
          {unregistered.length === 0 ? (
            <Empty>Todos los periodos terminados tienen asistencia.</Empty>
          ) : (
            <ul className="divide-y divide-uecg-line max-h-[360px] overflow-y-auto custom-scrollbar">
              {unregistered.map((u) => (
                <li key={`${u.classroomId}-${u.period}-${u.endTime}`} className="px-5 py-3">
                  <p className="text-caption font-black uppercase tracking-wide text-uecg-dark dark:text-white">
                    {u.subject} · {u.classroom}
                  </p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    {u.teacher} · {u.period} (terminó {u.endTime})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Casos de fuga" count={s.escapes}>
          {escapes.length === 0 ? (
            <Empty>Sin casos de fuga por ahora.</Empty>
          ) : (
            <ul className="divide-y divide-uecg-line max-h-[360px] overflow-y-auto custom-scrollbar">
              {escapes.map((e) => (
                <li key={e.studentId} className="px-5 py-3">
                  <p className="text-caption font-black uppercase tracking-wide text-uecg-dark dark:text-white">
                    {e.name}
                  </p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    {e.classroom} · {e.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Por curso" count={classrooms.length}>
        {classrooms.length === 0 ? (
          <Empty>No hay cursos con clases hoy.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-micro font-black uppercase tracking-widest text-uecg-gray border-b border-uecg-line">
                  <th className="px-5 py-3">Curso</th>
                  <th className="px-5 py-3 text-right">Estudiantes</th>
                  <th className="px-5 py-3 text-right">Con ausencia</th>
                  <th className="px-5 py-3 text-right">Atrasos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line">
                {classrooms.map((c) => (
                  <tr
                    key={c.classroomId}
                    className={`text-caption font-bold text-uecg-dark dark:text-white ${
                      onOpenClassroom ? 'cursor-pointer hover:bg-gray-50' : ''
                    }`}
                    onClick={() => onOpenClassroom?.(c.classroomId)}
                  >
                    <td className="px-5 py-3 uppercase">
                      {c.label}
                      {onOpenClassroom && (
                        <span className="ml-2 text-micro font-black tracking-widest text-uecg-blue normal-case">
                          ver monitor →
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">{c.students}</td>
                    <td className={`px-5 py-3 text-right ${c.absent > 0 ? 'text-red-600' : ''}`}>{c.absent}</td>
                    <td className={`px-5 py-3 text-right ${c.late > 0 ? 'text-yellow-700' : ''}`}>{c.late}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}

export default TodayOverview
