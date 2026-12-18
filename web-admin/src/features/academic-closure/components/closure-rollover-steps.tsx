import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { AlertTriangle, ArrowRight, CheckCircle2, Search, Undo2, UserMinus, UserPlus, Users } from 'lucide-react'
import { Badge, Button, Spinner, confirm, prompt, type BadgeTone, SwissFormSelect } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { apiErrorMessage, asApiError } from '@/shared/api/api-error'
import { ClosureWizardService } from '../api/closure-wizard.service'
import type { ContinuityStudent, PromotionOutcome, WizardStep } from '../types/closure-wizard.types'
import { matchesWords } from '@/shared/lib/search'
import { Tooltip } from '@/shared/ui/tooltip'
import { offerUndo } from '@/shared/lib/optimistic'

const OUTCOME: Record<PromotionOutcome, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Sin dictamen', tone: 'neutral' },
  PROMOVIDO: { label: 'Promovido', tone: 'success' },
  RETENIDO: { label: 'Retenido', tone: 'danger' },
  EGRESADO: { label: 'Egresado', tone: 'info' },
}

const REASONS = ['Cambio de domicilio', 'Traslado a otra unidad educativa', 'Abandono', 'Decisión de la familia']

function Loading() {
  return (
    <div className="flex justify-center py-10">
      <Spinner />
    </div>
  )
}

function LoadError({ error }: { error: unknown }) {
  return <p className="text-caption text-uecg-danger">{apiErrorMessage(asApiError(error), 'No se pudo cargar.')}</p>
}

/** Invalida el estado del asistente y todas sus vistas (continuidad, cursos, paso de curso). */
function useRefreshWizard() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['closure-wizard'] })
}

// ===========================================================
// QUIÉN CONTINÚA
// ===========================================================

export function ContinuityStep({ readOnly = false }: { readOnly?: boolean }) {
  const refresh = useRefreshWizard()
  const q = useQuery({ queryKey: ['closure-wizard', 'continuity'], queryFn: ClosureWizardService.getContinuity })
  const [classroom, setClassroom] = useState('')
  const [search, setSearch] = useState('')
  const [onlyLeaving, setOnlyLeaving] = useState(false)

  // Reversible y no avisa a nadie → sin confirmación extra y con «Deshacer» (DECISIONES_UX §2.2).
  const save = useMutation({
    mutationFn: (v: { student: ContinuityStudent; continuity: ContinuityStudent['continuity']; reason?: string }) =>
      ClosureWizardService.setContinuity([{ enrollmentId: v.student.enrollmentId, continuity: v.continuity, reason: v.reason }]),
    onSuccess: (_d, v) => {
      refresh()
      const before = v.student
      offerUndo({
        message: v.continuity === 'LEAVES' ? `${before.name} no continúa` : `${before.name} continúa`,
        description: v.reason,
        undo: () =>
          ClosureWizardService.setContinuity([
            { enrollmentId: before.enrollmentId, continuity: before.continuity, reason: before.reason ?? undefined },
          ]).then(() => refresh()),
      })
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudo guardar.')),
  })
  const confirmList = useMutation({
    mutationFn: ClosureWizardService.confirmContinuity,
    onSuccess: () => {
      toast.success('Lista de continuidad confirmada')
      refresh()
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudo confirmar.')),
  })

  const data = q.data
  const classrooms = useMemo(() => {
    const seen = new Map<string, string>()
    for (const s of data?.students ?? []) seen.set(s.classroomId, s.classroom)
    return [...seen.entries()]
  }, [data])
  const rows = useMemo(() => {
    return (data?.students ?? []).filter(
      (s) =>
        (!classroom || s.classroomId === classroom) &&
        (!onlyLeaving || s.continuity === 'LEAVES') &&
        matchesWords(s.name, search),
    )
  }, [data, classroom, search, onlyLeaving])

  if (q.isLoading) return <Loading />
  if (q.isError || !data) return <LoadError error={q.error} />

  const markLeaves = async (s: ContinuityStudent) => {
    const reason = await prompt({
      title: `¿${s.name} no continúa en ${data.academicYear.year + 1}?`,
      description: `Motivos frecuentes: ${REASONS.join(' · ')}.`,
      label: 'Motivo',
      placeholder: REASONS[0],
      required: true,
      maxLength: 200,
      confirmLabel: 'Marcar que no continúa',
    })
    if (reason) save.mutate({ student: s, continuity: 'LEAVES', reason })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="border border-uecg-line p-3">
          <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">Continúan</p>
          <p className="text-2xl font-black text-uecg-success">{data.continues}</p>
        </div>
        <div className="border border-uecg-line p-3">
          <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">No continúan</p>
          <p className={cn('text-2xl font-black', data.leaves ? 'text-uecg-danger' : 'text-uecg-text')}>{data.leaves}</p>
        </div>
        <div className="border border-uecg-line p-3 col-span-2 sm:col-span-1 flex flex-col justify-center gap-2">
          {data.confirmedAt || readOnly ? (
            <Badge tone="success" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
              Confirmada
            </Badge>
          ) : (
            <Button
              variant="primary"
              size="sm"
              disabled={confirmList.isPending}
              onClick={async () => {
                if (
                  await confirm({
                    title: '¿Confirmar la lista de continuidad?',
                    description: `${data.continues} estudiante(s) pasarán a ${data.academicYear.year + 1} y ${data.leaves} no. Si después cambias a alguien, tendrás que volver a confirmar.`,
                    confirmLabel: 'Confirmar lista',
                  })
                )
                  confirmList.mutate()
              }}
            >
              {confirmList.isPending ? <Spinner /> : <CheckCircle2 className="w-4 h-4" />} Confirmar lista
            </Button>
          )}
        </div>
      </div>

      <p className="text-micro text-uecg-secondary">
        Todos continúan por defecto. Marca solo a quien se va, con su motivo. Más adelante los padres podrán confirmarlo desde la app.
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <SwissFormSelect
          value={classroom}
          onChange={(e) => setClassroom(e.target.value)}
          className="border border-uecg-line bg-uecg-field px-2 py-1.5 text-caption text-uecg-text"
          aria-label="Curso"
        >
          <option value="">Todos los cursos</option>
          {classrooms.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </SwissFormSelect>
        <label className="flex-1 flex items-center gap-2 border border-uecg-line bg-uecg-field px-2">
          <Search className="w-3.5 h-3.5 text-uecg-secondary" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar estudiante"
            className="flex-1 bg-transparent py-1.5 text-caption text-uecg-text outline-none"
          />
        </label>
        <label className="flex items-center gap-2 text-caption text-uecg-text">
          <input type="checkbox" checked={onlyLeaving} onChange={(e) => setOnlyLeaving(e.target.checked)} /> Solo los que se van
        </label>
      </div>

      <ul className="border border-uecg-line divide-y divide-uecg-line max-h-[28rem] overflow-y-auto">
        {rows.length === 0 && <li className="px-3 py-6 text-center text-caption text-uecg-secondary">Sin estudiantes con ese filtro.</li>}
        {rows.map((s) => (
          <li key={s.enrollmentId} className="flex items-center gap-3 px-3 py-2">
            <span className="flex-1 min-w-0">
              <span className={cn('block truncate text-caption font-bold', s.continuity === 'LEAVES' ? 'text-uecg-secondary line-through' : 'text-uecg-text')}>
                {s.name}
              </span>
              <span className="block text-micro text-uecg-secondary truncate">
                {s.classroom}
                {s.reason && ` · ${s.reason}`}
              </span>
            </span>
            <Badge tone={OUTCOME[s.promotionStatus].tone}>{OUTCOME[s.promotionStatus].label}</Badge>
            {s.movedToNextYear ? (
              <Badge tone="brand">Ya pasó</Badge>
            ) : readOnly ? null : s.continuity === 'LEAVES' ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={save.isPending}
                onClick={() => save.mutate({ student: s, continuity: 'CONTINUES' })}
              >
                <UserPlus className="w-3.5 h-3.5" /> Continúa
              </Button>
            ) : (
              <Button variant="ghost" size="sm" disabled={save.isPending} onClick={() => markLeaves(s)}>
                <UserMinus className="w-3.5 h-3.5" /> No continúa
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ===========================================================
// CURSOS Y PARALELOS DE LA GESTIÓN SIGUIENTE
// ===========================================================

export function ProjectionStep({ step, readOnly = false }: { step: WizardStep; readOnly?: boolean }) {
  const refresh = useRefreshWizard()
  const q = useQuery({ queryKey: ['closure-wizard', 'projection'], queryFn: ClosureWizardService.getProjection })
  const [edits, setEdits] = useState<Record<string, number>>({})
  const apply = useMutation({
    mutationFn: ClosureWizardService.applyProjection,
    onSuccess: (r) => {
      toast.success(r.message)
      setEdits({})
      refresh()
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudieron crear los cursos.')),
  })

  if (q.isLoading) return <Loading />
  if (q.isError || !q.data) return <LoadError error={q.error} />
  const data = q.data
  if (!data.nextYear) return null
  const nextYear = data.nextYear.year

  const sectionsFor = (c: (typeof data.courses)[number]) => edits[c.key] ?? Math.max(c.proposedSections, c.existing.length)
  const toCreate = data.courses
    .map((c) => ({ c, n: sectionsFor(c) - c.existing.length }))
    .filter((x) => x.n > 0)
  const blocked = step.status === 'blocked' || readOnly

  return (
    <div className="flex flex-col gap-3">
      {data.provisional && (
        <p className="flex gap-2 text-caption text-uecg-warning">
          <AlertTriangle className="w-4 h-4 shrink-0" /> Hay estudiantes sin dictamen: los números son provisionales.
        </p>
      )}
      <p className="text-micro text-uecg-secondary">
        Llegan = promovidos del grado anterior + retenidos del mismo grado + inscripciones nuevas ya cargadas en {nextYear}.
        No cuentan los {data.leaving} que no continúan ni los {data.graduates} egresados. Puedes cambiar la cantidad de paralelos antes de aprobar.
      </p>

      <div className="border border-uecg-line overflow-x-auto">
        <table className="w-full text-caption">
          <thead className="bg-uecg-surface text-micro uppercase tracking-wider text-uecg-secondary">
            <tr>
              <th className="text-left px-3 py-2">Curso {nextYear}</th>
              <Tooltip content={"Promovidos del grado anterior"}>
                <th className="px-2 py-2" tabIndex={0}>Suben</th>
              </Tooltip>
              <Tooltip content={"Retenidos que repiten"}>
                <th className="px-2 py-2" tabIndex={0}>Repiten</th>
              </Tooltip>
              <Tooltip content={"Inscripciones nuevas"}>
                <th className="px-2 py-2" tabIndex={0}>Nuevos</th>
              </Tooltip>
              <th className="px-2 py-2">Total</th>
              <th className="px-2 py-2">Paralelos</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-uecg-line">
            {data.courses.map((c) => {
              const n = sectionsFor(c)
              return (
                <tr key={c.key} className={cn(c.empty && 'bg-uecg-warning-soft/40')}>
                  <td className="px-3 py-2 align-top">
                    <span className="font-bold text-uecg-text">{c.label}</span>
                    {c.existing.length > 0 && (
                      <span className="ml-2 text-micro text-uecg-success">creado: {c.existing.map((e) => e.section).join(', ')}</span>
                    )}
                    {c.warnings.map((w) => (
                      <span key={w} className="block text-micro text-uecg-warning">
                        {w}
                      </span>
                    ))}
                  </td>
                  <td className="px-2 py-2 text-center align-top">{c.promoted + c.pendingDictamen}</td>
                  <td className="px-2 py-2 text-center align-top">{c.retained}</td>
                  <td className="px-2 py-2 text-center align-top">{c.newEnrollments}</td>
                  <td className="px-2 py-2 text-center align-top font-black">{c.total}</td>
                  <td className="px-2 py-2 text-center align-top">
                    <input
                      type="number"
                      min={c.existing.length}
                      max={6}
                      value={n}
                      disabled={blocked}
                      onChange={(e) =>
                        setEdits((x) => ({ ...x, [c.key]: Math.max(c.existing.length, Math.min(6, Number(e.target.value) || 0)) }))
                      }
                      className="w-14 border border-uecg-line bg-uecg-field px-1 py-1 text-center text-caption text-uecg-text"
                      aria-label={`Paralelos de ${c.label}`}
                    />
                    <span className="block text-micro text-uecg-secondary">
                      {n > 0 && c.total > 0 ? `~${Math.ceil(c.total / n)} c/u · tope ${c.capacityPerSection}` : `tope ${c.capacityPerSection}`}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {readOnly ? null : toCreate.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption text-uecg-text">
            Se crearán {toCreate.reduce((a, x) => a + x.n, 0)} curso(s): {toCreate.map((x) => `${x.c.label} (${x.n})`).join(', ')}.
          </p>
          <div>
            <Button
              variant="primary"
              disabled={blocked || apply.isPending}
              onClick={async () => {
                if (
                  await confirm({
                    title: `¿Crear los cursos de ${nextYear}?`,
                    description: `Se crean en la gestión ${nextYear} (en planificación). No se borra ningún curso. Después falta asignar docentes y materias en Carga Horaria ${nextYear}.`,
                    confirmLabel: 'Aprobar y crear',
                  })
                )
                  apply.mutate(toCreate.map((x) => ({ level: x.c.level, grade: x.c.grade, shift: x.c.shift, sections: sectionsFor(x.c) })))
              }}
            >
              {apply.isPending ? <Spinner /> : <CheckCircle2 className="w-4 h-4" />} Aprobar y crear cursos
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-caption text-uecg-success">Todos los cursos propuestos ya existen en {nextYear}.</p>
      )}
      {data.courses.some((c) => c.empty) && (
        <p className="text-micro text-uecg-secondary">
          Los cursos vacíos se llenan con inscripciones nuevas: en{' '}
          <Link to="/enrollments" className="font-black text-uecg-blue hover:underline">
            Inscripciones
          </Link>{' '}
          elige la gestión {nextYear} al inscribir.
        </p>
      )}
    </div>
  )
}

// ===========================================================
// PASO DE CURSO
// ===========================================================

export function MigrationStep({ step, readOnly = false }: { step: WizardStep; readOnly?: boolean }) {
  const refresh = useRefreshWizard()
  const blocked = step.status === 'blocked'
  const q = useQuery({
    queryKey: ['closure-wizard', 'rollover'],
    queryFn: ClosureWizardService.previewRollover,
    enabled: !blocked,
  })
  const [open, setOpen] = useState<string | null>(null)
  const done = (r: { message: string }) => {
    toast.success(r.message)
    refresh()
  }
  const onError = (e: unknown) => toast.error(apiErrorMessage(asApiError(e), 'No se pudo completar.'))
  const execute = useMutation({ mutationFn: ClosureWizardService.executeRollover, onSuccess: done, onError })
  const undo = useMutation({ mutationFn: ClosureWizardService.undoRollover, onSuccess: done, onError })

  if (blocked) return null
  if (q.isLoading) return <Loading />
  if (q.isError || !q.data) return <LoadError error={q.error} />
  const p = q.data
  const nextYear = p.nextYear.year
  const canRun = p.moves.length > 0 && p.unassigned.length === 0 && p.pending.length === 0 && p.continuityConfirmed

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Pasan ahora', n: p.moves.length, tone: 'text-uecg-blue' },
          { label: 'Ya inscritos', n: p.alreadyMoved, tone: 'text-uecg-success' },
          { label: 'Egresan', n: p.graduates.length, tone: 'text-uecg-text' },
          { label: 'No continúan', n: p.leaving.length, tone: 'text-uecg-text' },
        ].map((x) => (
          <div key={x.label} className="border border-uecg-line p-3">
            <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">{x.label}</p>
            <p className={cn('text-2xl font-black', x.tone)}>{x.n}</p>
          </div>
        ))}
      </div>

      {p.unassigned.length > 0 && (
        <div className="border border-uecg-danger/30 bg-uecg-danger-soft p-3 flex flex-col gap-1">
          <p className="text-caption font-black text-uecg-danger">{p.unassigned.length} sin curso de destino</p>
          {p.unassigned.slice(0, 8).map((u) => (
            <p key={u.enrollmentId} className="text-micro text-uecg-text">
              {u.name} ({u.from}): {u.reason}
            </p>
          ))}
        </div>
      )}
      {p.pending.length > 0 && (
        <p className="text-caption text-uecg-warning">{p.pending.length} estudiante(s) sin dictamen no pasan hasta emitirlo.</p>
      )}
      {p.overCapacity.length > 0 && (
        <p className="flex gap-2 text-caption text-uecg-warning">
          <AlertTriangle className="w-4 h-4 shrink-0" /> Sobre el cupo: {p.overCapacity.join(', ')}. Agrega un paralelo en el paso anterior o
          revisa la capacidad.
        </p>
      )}

      {p.destinations.length > 0 && (
        <ul className="border border-uecg-line divide-y divide-uecg-line">
          {p.destinations.map((d) => {
            const total = d.before + d.incoming
            const moves = p.moves.filter((m) => m.toClassroomId === d.classroomId)
            return (
              <li key={d.classroomId}>
                <button
                  type="button"
                  onClick={() => setOpen(open === d.classroomId ? null : d.classroomId)}
                  disabled={moves.length === 0}
                  className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-uecg-surface disabled:hover:bg-transparent"
                >
                  <span className="flex-1 text-caption font-bold text-uecg-text">{d.label}</span>
                  <span className="text-micro text-uecg-secondary">
                    {d.before} ya + {d.incoming} llegan
                  </span>
                  <Badge tone={total > d.capacity ? 'danger' : total === 0 ? 'warning' : 'neutral'}>
                    {total}/{d.capacity}
                  </Badge>
                </button>
                {open === d.classroomId && (
                  <ul className="bg-uecg-surface px-3 pb-2 max-h-60 overflow-y-auto">
                    {moves.map((m) => (
                      <li key={m.sourceEnrollmentId} className="flex items-center gap-2 py-1 text-micro text-uecg-text">
                        <span className="flex-1 truncate">{m.name}</span>
                        <span className="text-uecg-secondary">{m.from}</span>
                        <ArrowRight className="w-3 h-3 text-uecg-secondary" />
                        <Badge tone={OUTCOME[m.outcome].tone}>{OUTCOME[m.outcome].label}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        {!readOnly && p.moves.length > 0 && (
          <Button
            variant="primary"
            disabled={!canRun || execute.isPending}
            onClick={async () => {
              if (
                await confirm({
                  title: `¿Inscribir a ${p.moves.length} estudiante(s) en ${nextYear}?`,
                  description: `Cada uno queda inscrito en su curso de ${nextYear} con su ficha RUDE como base. Se puede deshacer mientras ${nextYear} no tenga notas ni asistencia.`,
                  confirmLabel: 'Pasar de curso',
                })
              )
                execute.mutate()
            }}
          >
            {execute.isPending ? <Spinner /> : <Users className="w-4 h-4" />} Pasar de curso
          </Button>
        )}
        {!readOnly && p.alreadyMoved > 0 && (
          <Button
            variant="ghost"
            disabled={undo.isPending}
            onClick={async () => {
              if (
                await confirm({
                  title: '¿Deshacer el paso de curso?',
                  description: `Se quitan las ${p.alreadyMoved} inscripción(es) creadas en ${nextYear} por el asistente. Las inscripciones nuevas no se tocan.`,
                  confirmLabel: 'Deshacer',
                  tone: 'danger',
                })
              )
                undo.mutate()
            }}
          >
            {undo.isPending ? <Spinner /> : <Undo2 className="w-4 h-4" />} Deshacer
          </Button>
        )}
      </div>
      {!p.continuityConfirmed && <p className="text-micro text-uecg-warning">Primero confirma la lista de quién continúa.</p>}
    </div>
  )
}
