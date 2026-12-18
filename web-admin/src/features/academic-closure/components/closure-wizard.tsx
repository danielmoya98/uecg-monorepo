import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  AlertTriangle,
  BellRing,
  Calculator,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  ClipboardCheck,
  Clock,
  FileSignature,
  GraduationCap,
  Lock,
  MinusCircle,
  RefreshCw,
  Settings2,
  Table2,
  UserCheck,
  Users,
} from 'lucide-react'
import { Badge, Button, Spinner, confirm, type BadgeTone, SkeletonList, SwissFormSelect, DateField } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { apiErrorMessage, asApiError } from '@/shared/api/api-error'
import { TrimestersService } from '@/features/academic-years/api/trimesters.service'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { ClosureWizardService } from '../api/closure-wizard.service'
import { AcademicClosureService } from '../api/academic-closure.service'
import { ContinuityStep, MigrationStep, ProjectionStep } from './closure-rollover-steps'
import { DecemberExamsStep } from './december-exams-step'
import type { SheetTarget } from './annual-sheet-page'
import type {
  ClosureWizardStatus,
  WizardStep,
  WizardStepId,
  WizardStepStatus,
  WizardTeacher,
} from '../types/closure-wizard.types'

const STATUS: Record<WizardStepStatus, { label: string; tone: BadgeTone; icon: ReactNode }> = {
  done: { label: 'Listo', tone: 'success', icon: <CheckCircle2 className="w-4 h-4" /> },
  todo: { label: 'Pendiente', tone: 'warning', icon: <CircleDashed className="w-4 h-4" /> },
  blocked: { label: 'Bloqueado', tone: 'neutral', icon: <Lock className="w-4 h-4" /> },
  warning: { label: 'Revisar', tone: 'warning', icon: <AlertTriangle className="w-4 h-4" /> },
  off: { label: 'No aplica', tone: 'neutral', icon: <MinusCircle className="w-4 h-4" /> },
  soon: { label: 'Próximamente', tone: 'neutral', icon: <Clock className="w-4 h-4" /> },
}

/** Qué es cada paso y qué dice la norma: la guía que ve la directora. */
const GUIDE: Record<WizardStepId, { icon: typeof GraduationCap; why: string; norm?: string }> = {
  grades: {
    icon: ClipboardCheck,
    why: 'Cada docente debe publicar la nota de todas sus materias en los tres trimestres. Un borrador no cuenta: el padre no lo ve y el cierre no lo toma.',
    norm: 'Reglamento de Evaluación, art. 58: el promedio anual sale de los tres trimestres.',
  },
  requests: {
    icon: FileSignature,
    why: 'Los cambios de nota, las prórrogas y las actualizaciones de datos RUDE deben estar respondidos antes de cerrar: después ya no se pueden aplicar.',
  },
  students: {
    icon: UserCheck,
    why: 'Solo los estudiantes con inscripción confirmada reciben dictamen y pasan de curso. Los que siguen en revisión SIE u observados quedan fuera hasta regularizarlos.',
  },
  'close-trimester': {
    icon: Lock,
    why: 'Al cerrar el último trimestre las notas quedan fijas. Después, cualquier corrección pasa por una solicitud de cambio aprobada por Dirección.',
    norm: 'RM 0001/2026, art. 3: el 3.er trimestre termina el 2 de diciembre.',
  },
  averages: {
    icon: Calculator,
    why: 'El sistema calcula el promedio anual de cada materia con los tres trimestres. Una materia con promedio menor a 51 queda reprobada (en Primaria, con refuerzo pedagógico).',
    norm: 'Reglamento, art. 51 y 58.',
  },
  december: {
    icon: GraduationCap,
    why: 'La norma 2026 no contempla un examen de recuperación anual: el reforzamiento se hace dentro de cada trimestre. Actívalo en Ajustes solo si un instructivo distrital lo autoriza. No aplica a Primaria.',
    norm: 'Reglamento, art. 6.II.',
  },
  dictamen: {
    icon: GraduationCap,
    why: 'Define quién es promovido, retenido o egresado (6.º de Secundaria aprobado). En Secundaria, una o más materias con menos de 51 lo dejan retenido; en Primaria siempre es promovido, con refuerzo en esas materias (RM 0001/2026). Estudiantes y tutores reciben el aviso en la app.',
    norm: 'Reglamento, art. 51.',
  },
  'next-year': {
    icon: CalendarPlus,
    why: 'La gestión siguiente se crea «en planificación»: no afecta a la actual ni a la app hasta que se active al final del cierre.',
  },
  continuity: {
    icon: Users,
    why: 'Dirección marca quién continúa en el colegio y quién no (con el motivo). La inscripción de quien continúa se renueva sola, como dice la norma.',
    norm: 'RM 0001/2026, art. 16.',
  },
  projection: {
    icon: Users,
    why: 'El asistente calcula cuántos estudiantes llegan a cada curso (promovidos + retenidos − los que se van) y propone cursos y paralelos. Dirección los aprueba antes de crearlos. Los cursos que queden vacíos, como 1.º de Primaria, se llenan con las inscripciones nuevas.',
    norm: 'RM 0001/2026, art. 21 y 23: mínimo 21 para abrir paralelo, hasta 3 por grado, tope de 30 (Primaria) y 35 (Secundaria).',
  },
  migration: {
    icon: Users,
    why: 'Con una vista previa de quién va a qué curso, se inscribe a cada estudiante en la gestión siguiente. Se puede deshacer mientras la nueva gestión no tenga notas ni asistencia.',
  },
  activate: {
    icon: CheckCircle2,
    why: 'Solo cuando todo está en verde: se activa la gestión nueva y se cierra la actual. Egresados y tutores sin hijos inscritos quedan en solo lectura en la app.',
  },
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-BO', { day: 'numeric', month: 'long', timeZone: 'UTC' })

/** `onOpenSheet` abre la sábana de un curso (p. ej. desde la lista de retenidos). */
export function ClosureWizard({
  initialStep,
  onOpenSheet,
}: {
  initialStep?: WizardStepId | null
  onOpenSheet?: (target: SheetTarget) => void
}) {
  const qc = useQueryClient()
  const status = useQuery({
    queryKey: ['closure-wizard'],
    queryFn: () => ClosureWizardService.getStatus(),
  })
  const [selected, setSelected] = useState<WizardStepId | null>(initialStep ?? null)
  const [showSettings, setShowSettings] = useState(false)

  const data = status.data
  const steps = useMemo(() => data?.steps ?? [], [data])
  const current =
    steps.find((s) => s.id === selected) ??
    steps.find((s) => s.status === 'todo') ??
    steps.find((s) => s.status === 'warning') ??
    steps.find((s) => s.status === 'soon') ??
    steps[0]
  const counted = steps.filter((s) => s.status !== 'off' && s.status !== 'soon')
  const done = counted.filter((s) => s.status === 'done').length

  const refresh = () => qc.invalidateQueries({ queryKey: ['closure-wizard'] })

  if (status.isLoading) {
    return (
      <SkeletonList rows={5} avatar label="Cargando el asistente de cierre" />
    )
  }
  if (status.isError || !data || !current) {
    return (
      <div className="border border-uecg-line bg-uecg-card p-8 text-center text-caption text-uecg-danger">
        {apiErrorMessage(asApiError(status.error), 'No se pudo revisar el estado del cierre.')}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Progreso */}
      <div className="border border-uecg-line bg-uecg-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">
            Cierre de la gestión {data.academicYear.year} · termina el {fmtDate(data.academicYear.endDate)}
          </p>
          {data.academicYear.status === 'CLOSED' && (
            <p className="text-caption font-bold text-uecg-success">
              Gestión {data.academicYear.year} cerrada: el cierre terminó y solo se puede consultar.
            </p>
          )}
          <p className="text-sm font-bold text-uecg-text">
            {done} de {counted.length} pasos listos
          </p>
          <div className="mt-2 h-1.5 bg-uecg-surface overflow-hidden">
            <div
              className="h-full bg-uecg-blue transition-[width] duration-500"
              style={{ width: `${counted.length ? (done / counted.length) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={refresh} disabled={status.isFetching}>
            <RefreshCw className={cn('w-3.5 h-3.5', status.isFetching && 'animate-spin')} /> Revisar de nuevo
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setShowSettings((v) => !v)}>
            <Settings2 className="w-3.5 h-3.5" /> Ajustes
          </Button>
        </div>
      </div>

      {showSettings && <SettingsPanel data={data} onSaved={refresh} />}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-start">
        {/* Lista de pasos */}
        <ol className="border border-uecg-line bg-uecg-card divide-y divide-uecg-line">
          {steps.map((s, i) => {
            const st = STATUS[s.status]
            const active = s.id === current.id
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelected(s.id)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 flex items-start gap-3 transition-colors',
                    active ? 'bg-uecg-surface-tint' : 'hover:bg-uecg-surface',
                    (s.status === 'soon' || s.status === 'off') && 'opacity-60',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 w-6 h-6 shrink-0 flex items-center justify-center text-micro font-black border',
                      s.status === 'done'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : active
                          ? 'border-uecg-blue text-uecg-blue'
                          : 'border-uecg-line-strong text-uecg-gray',
                    )}
                  >
                    {s.status === 'done' ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-caption font-bold text-uecg-text leading-snug">{s.title}</span>
                    <span className="block text-micro text-uecg-secondary">{s.who}</span>
                  </span>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </button>
              </li>
            )
          })}
        </ol>

        {/* Detalle */}
        <StepDetail key={current.id} step={current} data={data} onChanged={refresh} onOpenSheet={onOpenSheet} />
      </div>
    </div>
  )
}

function StepDetail({
  step,
  data,
  onChanged,
  onOpenSheet,
}: {
  step: WizardStep
  data: ClosureWizardStatus
  onChanged: () => void
  onOpenSheet?: (target: SheetTarget) => void
}) {
  const guide = GUIDE[step.id]
  const Icon = guide.icon
  // Gestión cerrada: el asistente queda como consulta, sin acciones.
  const closed = data.academicYear.status === 'CLOSED'
  const st = STATUS[step.status]
  return (
    <section className="border border-uecg-line bg-uecg-card">
      <header className="p-5 border-b border-uecg-line flex items-start gap-4">
        <span className="w-10 h-10 shrink-0 flex items-center justify-center bg-uecg-surface-tint text-uecg-blue">
          <Icon className="w-5 h-5" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black text-uecg-text">{step.title}</h2>
            <Badge tone={st.tone} icon={st.icon}>
              {st.label}
            </Badge>
          </div>
          <p className="mt-1 text-caption text-uecg-gray">{guide.why}</p>
          {guide.norm && <p className="mt-1 text-micro text-uecg-secondary">Norma: {guide.norm}</p>}
        </div>
      </header>

      <div className="p-5 flex flex-col gap-4">
        <p
          className={cn(
            'text-caption font-bold',
            step.status === 'done' ? 'text-uecg-success' : step.status === 'todo' || step.status === 'warning' ? 'text-uecg-warning' : 'text-uecg-text',
          )}
        >
          {step.summary}
        </p>

        {step.blockers && step.blockers.length > 0 && (
          <ul className="border border-uecg-line bg-uecg-surface p-3 flex flex-col gap-1">
            {step.blockers.map((b) => (
              <li key={b} className="text-caption text-uecg-text flex gap-2">
                <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-uecg-secondary" /> {b}
              </li>
            ))}
          </ul>
        )}

        {step.id === 'grades' && <GradesStep data={data} />}
        {step.id === 'requests' && <RequestsStep data={data} />}
        {step.id === 'students' && <StudentsStep data={data} />}
        {step.id === 'close-trimester' && <CloseTrimesterStep step={step} data={data} onChanged={onChanged} />}
        {step.id === 'averages' && step.status !== 'blocked' && !closed && (
          <ActionButton
            icon={<Calculator className="w-4 h-4" />}
            label="Calcular promedios anuales"
            confirmTitle="¿Calcular los promedios anuales?"
            confirmText="Se calcula el promedio de los tres trimestres de cada materia. Puedes repetirlo si se corrige alguna nota."
            run={() => AcademicClosureService.calculateAnnualAverages({ academicYearId: data.academicYear.id })}
            onDone={onChanged}
          />
        )}
        {step.id === 'december' && step.status !== 'off' && !closed && (
          <DecemberExamsStep academicYearId={data.academicYear.id} onChanged={onChanged} />
        )}
        {step.id === 'dictamen' && <DictamenResult data={data} onOpenSheet={onOpenSheet} />}
        {step.id === 'dictamen' && step.status === 'todo' && !closed && (
          <ActionButton
            icon={<GraduationCap className="w-4 h-4" />}
            label="Emitir dictamen"
            confirmTitle={`¿Emitir el dictamen de promoción de ${data.academicYear.year}?`}
            confirmText="Estudiantes y tutores recibirán el resultado en la app."
            run={() => AcademicClosureService.generatePromotionDictamen({ academicYearId: data.academicYear.id })}
            onDone={onChanged}
          />
        )}
        {step.id === 'next-year' && <NextYearStep data={data} onChanged={onChanged} />}
        {step.id === 'continuity' && <ContinuityStep readOnly={closed} />}
        {step.id === 'projection' && data.nextYear && <ProjectionStep step={step} readOnly={closed} />}
        {step.id === 'migration' && <MigrationStep step={step} readOnly={closed} />}
        {step.id === 'activate' && step.status === 'todo' && !closed && (
          <ActionButton
            icon={<CheckCircle2 className="w-4 h-4" />}
            label={`Activar ${data.academicYear.year + 1}`}
            confirmTitle={`¿Activar ${data.academicYear.year + 1} y cerrar ${data.academicYear.year}?`}
            consequences={[
              `${data.academicYear.year} queda cerrada y solo se podrá consultar.`,
              `La app pasa a mostrar ${data.academicYear.year + 1}.`,
              'Egresados y tutores sin hijos inscritos quedan en solo lectura.',
              'No se puede deshacer desde el asistente.',
            ]}
            typeToConfirm={String(data.academicYear.year + 1)}
            run={() => ClosureWizardService.activateNextYear()}
            onDone={onChanged}
          />
        )}
      </div>
    </section>
  )
}

function ActionButton({
  icon,
  label,
  confirmTitle,
  confirmText,
  consequences,
  typeToConfirm,
  run,
  onDone,
  disabled,
}: {
  icon: ReactNode
  label: string
  confirmTitle: string
  confirmText?: string
  /** Efectos de la acción, una línea cada uno (en lugar de confirmText). */
  consequences?: string[]
  /** Texto que hay que escribir para confirmar (solo acciones críticas). */
  typeToConfirm?: string
  run: () => Promise<unknown>
  onDone: () => void
  disabled?: boolean
}) {
  const mutation = useMutation({
    mutationFn: run,
    onSuccess: () => {
      toast.success('Listo')
      onDone()
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudo completar la acción.')),
  })
  return (
    <div>
      <Button
        variant="primary"
        disabled={disabled || mutation.isPending}
        onClick={async () => {
          if (await confirm({ title: confirmTitle, description: confirmText, consequences, typeToConfirm, confirmLabel: label })) mutation.mutate()
        }}
      >
        {mutation.isPending ? <Spinner /> : icon} {label}
      </Button>
    </div>
  )
}

function GradesStep({ data }: { data: ClosureWizardStatus }) {
  const qc = useQueryClient()
  const remind = useMutation({
    mutationFn: (teacherIds?: string[]) =>
      ClosureWizardService.remindTeachers({ academicYearId: data.academicYear.id, teacherIds }),
    onSuccess: (r) => {
      toast.success(`Aviso enviado a ${r.notified} docente(s) en la app y el panel.`)
      qc.invalidateQueries({ queryKey: ['closure-wizard'] })
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudo enviar el aviso.')),
  })
  const { trimesters, teachers } = data.grades

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {trimesters.map((t) => {
          const pct = t.expected ? Math.floor((t.complete / t.expected) * 100) : 100
          return (
            <div key={t.id} className="border border-uecg-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-black text-uecg-text">{t.label}</span>
                <Badge tone={t.isOpen ? 'info' : 'neutral'}>{t.isOpen ? 'Abierto' : 'Cerrado'}</Badge>
              </div>
              <p className={cn('mt-1 text-2xl font-black', t.missing ? 'text-uecg-warning' : 'text-uecg-success')}>{pct}%</p>
              <p className="text-micro text-uecg-secondary">
                {t.missing ? `Faltan ${t.missing} de ${t.expected}` : `${t.expected} notas publicadas`}
                {t.drafts > 0 && ` · ${t.drafts} en borrador`}
              </p>
              <p className="text-micro text-uecg-secondary">Hasta el {fmtDate(t.endDate)}</p>
            </div>
          )
        })}
      </div>

      {teachers.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-caption font-black text-uecg-text">Docentes con notas pendientes ({teachers.length})</p>
            <div className="flex items-center gap-2">
              {data.lastReminderAt && (
                <span className="text-micro text-uecg-secondary">
                  Último aviso: {new Date(data.lastReminderAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              )}
              <Button
                variant="primary"
                size="sm"
                disabled={remind.isPending}
                onClick={async () => {
                  const ok = await confirm({
                    title: `¿Avisar a los ${teachers.length} docentes?`,
                    description: 'Cada docente recibe en la app y en el panel la lista de sus materias con notas pendientes y el plazo.',
                    confirmLabel: 'Enviar aviso',
                  })
                  if (ok) remind.mutate(undefined)
                }}
              >
                <BellRing className="w-3.5 h-3.5" /> Avisar a todos
              </Button>
            </div>
          </div>
          <ul className="border border-uecg-line divide-y divide-uecg-line">
            {teachers.map((t) => (
              <TeacherRow key={t.teacherId} teacher={t} onRemind={() => remind.mutate([t.teacherId])} busy={remind.isPending} />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function TeacherRow({ teacher, onRemind, busy }: { teacher: WizardTeacher; onRemind: () => void; busy: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <li>
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" className="flex-1 min-w-0 flex items-center gap-2 text-left" onClick={() => setOpen((v) => !v)}>
          <ChevronDown className={cn('w-4 h-4 shrink-0 text-uecg-secondary transition-transform', open && 'rotate-180')} />
          <span className="truncate text-caption font-bold text-uecg-text">{teacher.name}</span>
          <span className="shrink-0 text-micro text-uecg-secondary">
            {teacher.items.length} materia(s) · faltan {teacher.missing}
          </span>
        </button>
        <Button variant="ghost" size="sm" onClick={onRemind} disabled={busy}>
          <BellRing className="w-3.5 h-3.5" /> Avisar
        </Button>
      </div>
      {open && (
        <ul className="px-9 pb-2 flex flex-col gap-1">
          {teacher.items.map((i) => (
            <li key={`${i.assignmentId}-${i.trimesterId}`} className="text-micro text-uecg-gray">
              <span className="font-bold text-uecg-text">{i.subject}</span> · {i.classroom} · {i.trimester}: faltan {i.missing}
              {i.drafts > 0 && ` (${i.drafts} en borrador)`}
              {i.lateEnrollments > 0 && ` · ${i.lateEnrollments} se inscribieron después: cargar la nota de su colegio anterior`}
              {i.trimesterClosed && (
                <span className="text-uecg-warning"> · Trimestre cerrado: el docente necesita una prórroga de Dirección para cargarlas</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function DictamenResult({ data, onOpenSheet }: { data: ClosureWizardStatus; onOpenSheet?: (target: SheetTarget) => void }) {
  const d = data.dictamen
  if (d.PROMOVIDO + d.RETENIDO + d.EGRESADO === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Promovidos', n: d.PROMOVIDO, tone: 'text-uecg-success' },
          { label: 'Retenidos', n: d.RETENIDO, tone: d.RETENIDO ? 'text-uecg-danger' : 'text-uecg-text' },
          { label: 'Egresados', n: d.EGRESADO, tone: 'text-uecg-blue' },
        ].map((x) => (
          <div key={x.label} className="border border-uecg-line p-3">
            <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">{x.label}</p>
            <p className={cn('text-2xl font-black', x.tone)}>{x.n}</p>
          </div>
        ))}
      </div>
      {d.retained.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-caption font-black text-uecg-text">Retenidos: repiten el grado en {data.academicYear.year + 1}</p>
          <ul className="border border-uecg-line divide-y divide-uecg-line max-h-80 overflow-y-auto">
            {d.retained.map((r) => (
              <li key={r.enrollmentId} className="px-3 py-2 flex items-start gap-2">
                <span className="flex-1 min-w-0">
                  <span className="block text-caption font-bold text-uecg-text">
                    {r.name} <span className="font-normal text-uecg-secondary">· {r.classroom}</span>
                  </span>
                  {r.reason && <span className="block text-micro text-uecg-gray">{r.reason}</span>}
                </span>
                {onOpenSheet && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenSheet({ academicYearId: data.academicYear.id, classroomId: r.classroomId, search: r.name })}
                  >
                    <Table2 className="w-3.5 h-3.5" /> Ver notas
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <p className="text-micro text-uecg-secondary">
            Si un resultado no corresponde, corrige la nota con una solicitud de cambio: el asistente pedirá recalcular y volver a emitir el dictamen.
          </p>
        </div>
      )}
    </div>
  )
}

function RequestsStep({ data }: { data: ClosureWizardStatus }) {
  const r = data.requests
  const rows = [
    { n: r.gradeChangeRequests, label: 'Cambios de nota', to: '/grades' },
    { n: r.extensionRequests, label: 'Prórrogas pedidas por docentes', to: '/grades' },
    { n: r.dataUpdates, label: 'Actualizaciones de datos RUDE', to: '/data-updates' },
  ]
  return (
    <ul className="border border-uecg-line divide-y divide-uecg-line">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center justify-between gap-2 px-3 py-2">
          <span className="text-caption text-uecg-text">{row.label}</span>
          {row.n > 0 ? (
            <Link to={row.to} className="text-caption font-black text-uecg-blue hover:underline">
              {row.n} pendiente(s) →
            </Link>
          ) : (
            <Badge tone="success">Al día</Badge>
          )}
        </li>
      ))}
    </ul>
  )
}

function StudentsStep({ data }: { data: ClosureWizardStatus }) {
  if (data.irregularStudents.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <ul className="border border-uecg-line divide-y divide-uecg-line max-h-80 overflow-y-auto">
        {data.irregularStudents.map((s) => (
          <li key={s.enrollmentId} className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0">
              <span className="block truncate text-caption font-bold text-uecg-text">{s.name}</span>
              <span className="block text-micro text-uecg-secondary">{s.classroom}</span>
            </span>
            <Badge tone="warning">{s.status === 'REVISION_SIE' ? 'Revisión SIE' : 'Observado'}</Badge>
          </li>
        ))}
      </ul>
      <Link to="/enrollments" className="text-caption font-black text-uecg-blue hover:underline">
        Ir a Inscripciones para confirmarlos →
      </Link>
    </div>
  )
}

function CloseTrimesterStep({ step, data, onChanged }: { step: WizardStep; data: ClosureWizardStatus; onChanged: () => void }) {
  const open = data.grades.trimesters.filter((t) => t.isOpen)
  if (open.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {open.map((t) => (
        <ActionButton
          key={t.id}
          icon={<Lock className="w-4 h-4" />}
          label={`Cerrar el ${t.label}`}
          confirmTitle={`¿Cerrar el ${t.label}?`}
          confirmText="Las notas quedan fijas y los docentes ya no podrán editarlas. Las correcciones posteriores requieren una solicitud de cambio."
          disabled={step.status === 'blocked'}
          run={() => TrimestersService.update(t.id, { isOpen: false })}
          onDone={onChanged}
        />
      ))}
    </div>
  )
}

/** Primer lunes de febrero: inicio habitual de la gestión (la RM de cada año manda). */
function firstMondayOfFebruary(year: number) {
  const d = new Date(Date.UTC(year, 1, 1))
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

function NextYearStep({ data, onChanged }: { data: ClosureWizardStatus; onChanged: () => void }) {
  const nextYear = data.academicYear.year + 1
  const [start, setStart] = useState(firstMondayOfFebruary(nextYear))
  const [end, setEnd] = useState(`${nextYear}-12-11`)
  const [mode, setMode] = useState<'DIRECT_SHEET' | 'PEDAGOGICAL_NOTEBOOK'>('DIRECT_SHEET')

  if (data.nextYear) {
    return (
      <p className="text-caption text-uecg-gray">
        Del {fmtDate(data.nextYear.startDate)} al {fmtDate(data.nextYear.endDate)}. Sus cursos se definen en el paso «Cursos y paralelos».
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3 border border-uecg-line p-4">
      <p className="text-micro text-uecg-secondary">
        Fechas sugeridas: ajústalas cuando salga la RM de {nextYear}. Se pueden cambiar mientras esté en planificación.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="text-micro font-bold uppercase text-uecg-secondary">
          Inicio
          <DateField value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full border border-uecg-line bg-uecg-field px-2 py-1.5 text-caption text-uecg-text" />
        </label>
        <label className="text-micro font-bold uppercase text-uecg-secondary">
          Fin
          <DateField value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full border border-uecg-line bg-uecg-field px-2 py-1.5 text-caption text-uecg-text" />
        </label>
        <label className="text-micro font-bold uppercase text-uecg-secondary">
          Registro de notas
          <SwissFormSelect value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="mt-1 w-full border border-uecg-line bg-uecg-field px-2 py-1.5 text-caption text-uecg-text">
            <option value="DIRECT_SHEET">Planilla trimestral</option>
            <option value="PEDAGOGICAL_NOTEBOOK">Cuaderno pedagógico</option>
          </SwissFormSelect>
        </label>
      </div>
      <p className="text-micro text-uecg-secondary">El modo de registro de notas no se puede cambiar después de crear la gestión.</p>
      <ActionButton
        icon={<CalendarPlus className="w-4 h-4" />}
        label={`Crear gestión ${nextYear}`}
        confirmTitle={`¿Crear la gestión ${nextYear} en planificación?`}
        confirmText={`No cambia nada de ${data.academicYear.year}: la nueva gestión queda inactiva hasta el último paso del cierre.`}
        run={() =>
          AcademicYearsService.create({
            year: nextYear,
            name: `Gestión Académica ${nextYear}`,
            startDate: start,
            endDate: end,
            status: 'PLANNING',
            gradingMode: mode,
          })
        }
        onDone={onChanged}
      />
    </div>
  )
}

function SettingsPanel({ data, onSaved }: { data: ClosureWizardStatus; onSaved: () => void }) {
  const save = useMutation({
    mutationFn: ClosureWizardService.updateSettings,
    onSuccess: () => {
      toast.success('Ajustes guardados')
      onSaved()
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudieron guardar los ajustes.')),
  })
  const on = data.settings.enableDecemberExam
  return (
    <div className="border border-uecg-line bg-uecg-card p-4 flex flex-col gap-3">
      <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">
        Ajustes opcionales · por defecto se aplica la norma
      </p>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-caption font-bold text-uecg-text">Examen de recuperación de diciembre</p>
          <p className="text-micro text-uecg-gray">
            La RM 0001/2026 y el Reglamento no lo contemplan. Actívalo solo si un instructivo de la Dirección Distrital lo autoriza. No aplica a Primaria.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Examen de recuperación de diciembre"
          disabled={save.isPending}
          onClick={() => save.mutate({ enableDecemberExam: !on })}
          className={cn('relative w-11 h-6 shrink-0 transition-colors', on ? 'bg-uecg-blue' : 'bg-uecg-line-strong')}
        >
          <span className={cn('absolute top-0.5 w-5 h-5 bg-white transition-[left]', on ? 'left-[22px]' : 'left-0.5')} />
        </button>
      </div>
    </div>
  )
}
