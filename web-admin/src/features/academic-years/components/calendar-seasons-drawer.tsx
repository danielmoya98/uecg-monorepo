import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BellRing, CalendarRange, History, Pencil, Plus, Snowflake, Trash2, Wand2 } from 'lucide-react'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { Badge, Button, confirm, DateField, prompt, SkeletonList, Spinner, Tabs, SwissFormSelect, SwissTextarea } from '@/shared/ui'
import { CalendarSeasonsService } from '../api/calendar-seasons.service'
import { errorMessage, isReasonRequired, useCalendarSeasonsData } from '../hooks/use-calendar-seasons-data'
import type {
  AcademicYearData,
  CalendarSeason,
  CalendarSeasonType,
  SchoolDaysSummary,
  SeasonChange,
  SeasonNotice,
  SeasonPeriodTime,
  ShiftValue,
} from '../types/academic-years.types'
import { Tooltip } from '@/shared/ui/tooltip'

const TRIMESTER_LABEL: Record<string, string> = {
  PRIMER_TRIMESTRE: '1er trimestre',
  SEGUNDO_TRIMESTRE: '2do trimestre',
  TERCER_TRIMESTRE: '3er trimestre',
}

interface CalendarSeasonsDrawerProps {
  isOpen: boolean
  onClose: () => void
  academicYear: AcademicYearData | null
  /** Sin el permiso manage:all:CalendarSeason el cajón es de solo lectura. */
  canManage: boolean
}

const SEASON_LABEL: Record<CalendarSeasonType, string> = {
  PEDAGOGICAL_BREAK: 'Descanso pedagógico',
  WINTER_SCHEDULE: 'Horario de invierno',
  CLASS_SUSPENSION: 'Suspensión de clases',
}
const SEASON_TONE: Record<CalendarSeasonType, 'warning' | 'info' | 'danger'> = {
  PEDAGOGICAL_BREAK: 'warning',
  WINTER_SCHEDULE: 'info',
  CLASS_SUSPENSION: 'danger',
}
const SHIFT_LABEL: Record<ShiftValue, string> = { MANANA: 'Mañana', TARDE: 'Tarde', NOCHE: 'Noche' }
const ACTION_LABEL: Record<SeasonChange['action'], string> = {
  CREATED: 'Registró',
  UPDATED: 'Modificó',
  DELETED: 'Eliminó',
  NOTIFIED: 'Avisó',
}
const AUDIENCES = [
  { role: 'PADRE', label: 'Padres' },
  { role: 'ESTUDIANTE', label: 'Estudiantes' },
  { role: 'DOCENTE', label: 'Docentes' },
]

const fmt = (iso: string, withWeekday = true) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-BO', {
    ...(withWeekday ? { weekday: 'short' as const } : {}),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
const range = (s: { startDate: string; endDate: string | null }) =>
  `${fmt(s.startDate)} → ${s.endDate ? fmt(s.endDate) : 'hasta nuevo aviso'}`
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const label = 'text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block'

/** Si la API exige motivo (días ya pasados), lo pide y reintenta. */
async function withReason(run: (reason?: string) => Promise<unknown>) {
  try {
    await run()
    return true
  } catch (e) {
    if (!isReasonRequired(e)) return false
    const reason = await prompt({
      title: 'Motivo del cambio',
      description: errorMessage(e, ''),
      label: 'Motivo',
      placeholder: 'Ej. La Distrital amplió el descanso por el frío',
      required: true,
      multiline: true,
      maxLength: 500,
      confirmLabel: 'Guardar con motivo',
    })
    if (!reason) return false
    try {
      await run(reason)
      return true
    } catch {
      return false
    }
  }
}

// ───────────────────────────── Contador de 200 días ─────────────────────────────

function SchoolDaysCard({ summary, loading }: { summary?: SchoolDaysSummary; loading: boolean }) {
  if (loading || !summary) {
    return (
      <div className="flex justify-center border border-uecg-line p-6">
        <Spinner size="md" className="text-uecg-blue" />
      </div>
    )
  }
  const short = summary.difference < 0
  const pct = Math.min(100, Math.round((summary.worked / summary.target) * 100))
  return (
    <section aria-label="Días lectivos" className="border border-uecg-line bg-uecg-card p-4 flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">Días lectivos trabajados</p>
          <p className="text-2xl font-black text-uecg-dark tabular-nums">
            {summary.worked}
            <span className="text-sm text-uecg-gray"> / {summary.target}</span>
          </p>
        </div>
        <Badge tone={short ? 'danger' : 'success'} size="md">
          {short ? `Faltan ${-summary.difference} días` : `Plan: ${summary.planned} días`}
        </Badge>
      </div>
      <div className="h-2 w-full bg-uecg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-2 bg-uecg-blue" style={{ width: `${pct}%` }} />
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div>
          <dt className="text-micro font-bold uppercase tracking-widest text-uecg-gray">Planificados</dt>
          <dd className="font-black tabular-nums text-uecg-text">{summary.planned}</dd>
        </div>
        <div>
          <dt className="text-micro font-bold uppercase tracking-widest text-uecg-gray">Por trabajar</dt>
          <dd className="font-black tabular-nums text-uecg-text">{summary.remaining}</dd>
        </div>
        <div>
          <dt className="text-micro font-bold uppercase tracking-widest text-uecg-gray">Feriados</dt>
          <dd className="font-black tabular-nums text-uecg-text">{summary.holidayDays}</dd>
        </div>
      </dl>
      <p className="text-micro font-bold uppercase tracking-widest leading-relaxed text-uecg-gray">
        {summary.trimesters.map((t) => `${TRIMESTER_LABEL[t.name] ?? t.name}: ${t.planned}`).join(' · ')}
        {summary.seasons.map((s) => ` · ${s.name}: −${s.schoolDaysLost}`).join('')}
      </p>
      {short && (
        <p className="text-micro font-bold uppercase tracking-widest leading-relaxed text-uecg-danger">
          {summary.reachesTargetOn
            ? `Al ritmo actual los 200 días se cumplirían el ${fmt(summary.reachesTargetOn)} (cierre previsto: ${fmt(summary.plannedEndDate)}).`
            : 'Con las fechas actuales no se alcanzan los 200 días.'}
        </p>
      )}
    </section>
  )
}

// ─────────────────────────────── Formulario ───────────────────────────────

interface FormPeriod extends SeasonPeriodTime {
  name: string
  isBreak: boolean
}

interface SeasonFormProps {
  year: AcademicYearData
  editing: CalendarSeason | null
  saving: boolean
  onCancel: () => void
  onSubmit: (data: {
    type: CalendarSeasonType
    name: string
    startDate: string
    endDate: string | null
    shift: ShiftValue | null
    notes: string | null
    periods: SeasonPeriodTime[]
  }) => void
}

function SeasonForm({ year, editing, saving, onCancel, onSubmit }: SeasonFormProps) {
  const [type, setType] = useState<CalendarSeasonType>(editing?.type ?? 'WINTER_SCHEDULE')
  const [name, setName] = useState(editing?.name ?? `${SEASON_LABEL.WINTER_SCHEDULE} ${year.year}`)
  const [startDate, setStartDate] = useState(editing?.startDate ?? '')
  const [endDate, setEndDate] = useState(editing?.endDate ?? '')
  const [openEnded, setOpenEnded] = useState(editing ? !editing.endDate : true)
  const [shift, setShift] = useState<ShiftValue>(editing?.shift ?? 'MANANA')
  const [notes, setNotes] = useState(editing?.notes ?? '')
  // Horas escritas por Dirección; null = todavía las sugeridas por la API.
  const [edited, setEdited] = useState<FormPeriod[] | null>(
    editing?.periods.length
      ? editing.periods.map((p) => ({
          classPeriodId: p.classPeriodId,
          startTime: p.startTime,
          endTime: p.endTime,
          name: p.classPeriod.name,
          isBreak: p.classPeriod.isBreak,
        }))
      : null,
  )
  const [gen, setGen] = useState({ start: '09:00', period: 30, recess: 10 })
  const isWinter = type === 'WINTER_SCHEDULE'

  // Horas sugeridas: las del último horario de invierno del turno o las normales.
  const defaults = useQuery({
    queryKey: ['calendar-seasons', 'defaults', shift],
    queryFn: () => CalendarSeasonsService.defaults(shift),
    enabled: isWinter && edited === null,
  })
  const loadingDefaults = edited === null && defaults.isLoading
  const source = edited === null ? (defaults.data?.source?.name ?? null) : null
  const periods: FormPeriod[] =
    edited ??
    (defaults.data?.periods ?? []).map(({ classPeriodId, startTime, endTime, name: n, isBreak }) => ({
      classPeriodId,
      startTime,
      endTime,
      name: n,
      isBreak,
    }))
  const setPeriods = (fn: (ps: FormPeriod[]) => FormPeriod[]) => setEdited(fn(periods))

  const changeType = (t: CalendarSeasonType) => {
    setType(t)
    if (!editing) setName(`${SEASON_LABEL[t]}${t === 'CLASS_SUSPENSION' ? '' : ` ${year.year}`}`)
    if (t === 'PEDAGOGICAL_BREAK') setOpenEnded(false)
  }

  /** Rellena el horario en cadena: ingreso + duración de periodo y de recreo. */
  const generate = () => {
    let cursor = toMin(gen.start)
    setPeriods((ps) =>
      ps.map((p) => {
        const len = p.isBreak ? gen.recess : gen.period
        const next = { ...p, startTime: toHHMM(cursor), endTime: toHHMM(cursor + len) }
        cursor += len
        return next
      }),
    )
  }

  const overlapAt = periods.findIndex((p, i) => toMin(p.endTime) <= toMin(p.startTime) || (i > 0 && toMin(p.startTime) < toMin(periods[i - 1].endTime)))
  const valid =
    name.trim().length >= 3 &&
    !!startDate &&
    (openEnded || (!!endDate && endDate >= startDate)) &&
    (!isWinter || (periods.length > 0 && overlapAt === -1))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    onSubmit({
      type,
      name: name.trim(),
      startDate,
      endDate: openEnded ? null : endDate,
      shift: type === 'PEDAGOGICAL_BREAK' ? null : isWinter ? shift : null,
      notes: notes.trim() || null,
      periods: isWinter ? periods.map(({ classPeriodId, startTime, endTime }) => ({ classPeriodId, startTime, endTime })) : [],
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 border border-uecg-line bg-uecg-surface p-4">
      <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2">
        {editing ? <Pencil className="w-4 h-4 text-uecg-blue" /> : <Plus className="w-4 h-4 text-uecg-blue" />}
        {editing ? 'Modificar temporada' : 'Nueva temporada'}
      </h3>

      {!editing && (
        <div role="radiogroup" aria-label="Tipo de temporada" className="grid grid-cols-3 gap-1">
          {(Object.keys(SEASON_LABEL) as CalendarSeasonType[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              onClick={() => changeType(t)}
              className={`border px-2 py-2 text-micro font-black uppercase tracking-wide cursor-pointer ${
                type === t ? 'border-uecg-blue bg-uecg-blue text-uecg-on-blue' : 'border-uecg-line bg-uecg-card text-uecg-gray hover:border-uecg-blue'
              }`}
            >
              {SEASON_LABEL[t]}
            </button>
          ))}
        </div>
      )}

      <div>
        <label htmlFor="season-name" className={label}>Nombre</label>
        <input id="season-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="uecg-field w-full font-bold" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="season-start" className={label}>Desde</label>
          <DateField
            id="season-start"
            value={startDate}
            min={year.startDate?.slice(0, 10)}
            max={year.endDate?.slice(0, 10)}
            onChange={(e) => setStartDate(e.target.value)}
            className="font-bold"
            wrapperClassName="w-full"
          />
        </div>
        <div>
          <label htmlFor="season-end" className={label}>Hasta</label>
          <DateField
            id="season-end"
            value={openEnded ? '' : endDate}
            min={startDate || year.startDate?.slice(0, 10)}
            max={year.endDate?.slice(0, 10)}
            disabled={openEnded}
            onChange={(e) => setEndDate(e.target.value)}
            className="font-bold"
            wrapperClassName="w-full"
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray cursor-pointer">
        <input type="checkbox" checked={openEnded} onChange={(e) => setOpenEnded(e.target.checked)} className="h-4 w-4 accent-uecg-blue" />
        Hasta nuevo aviso (se cierra cuando se conozca la fecha)
      </label>

      {isWinter && (
        <>
          <div>
            <label htmlFor="season-shift" className={label}>Turno</label>
            <SwissFormSelect
              id="season-shift"
              value={shift}
              onChange={(e) => {
                setShift(e.target.value as ShiftValue)
                setEdited(null)
              }}
              disabled={!!editing}
              className="uecg-field w-full font-bold"
            >
              {(Object.keys(SHIFT_LABEL) as ShiftValue[]).map((s) => (
                <option key={s} value={s}>{SHIFT_LABEL[s]}</option>
              ))}
            </SwissFormSelect>
          </div>

          <fieldset className="flex flex-col gap-2 border border-uecg-line bg-uecg-card p-3">
            <legend className="px-1 text-micro font-black uppercase tracking-widest text-uecg-dark">Horas de cada periodo</legend>
            {source && (
              <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">Sugeridas desde «{source}»</p>
            )}
            <div className="flex flex-wrap items-end gap-2 border-b border-uecg-line pb-3">
              <div>
                <label htmlFor="gen-start" className={label}>Ingreso</label>
                <input id="gen-start" type="time" value={gen.start} onChange={(e) => setGen({ ...gen, start: e.target.value })} className="uecg-field w-28 font-bold" />
              </div>
              <div>
                <label htmlFor="gen-period" className={label}>Periodo (min)</label>
                <input id="gen-period" type="number" min={10} max={90} value={gen.period} onChange={(e) => setGen({ ...gen, period: Number(e.target.value) })} className="uecg-field w-20 font-bold" />
              </div>
              <div>
                <label htmlFor="gen-recess" className={label}>Recreo (min)</label>
                <input id="gen-recess" type="number" min={0} max={60} value={gen.recess} onChange={(e) => setGen({ ...gen, recess: Number(e.target.value) })} className="uecg-field w-20 font-bold" />
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={generate} disabled={!periods.length}>
                <Wand2 className="w-3.5 h-3.5" /> Calcular
              </Button>
            </div>
            {loadingDefaults ? (
              <div className="flex justify-center p-4"><Spinner size="md" className="text-uecg-blue" /></div>
            ) : (
              periods.map((p, i) => (
                <div key={p.classPeriodId} className={`grid grid-cols-[1fr_auto_auto] items-center gap-2 ${p.isBreak ? 'text-uecg-gray' : ''}`}>
                  <span className={`text-xs font-black uppercase tracking-wide ${i === overlapAt ? 'text-uecg-danger' : ''}`}>{p.name}</span>
                  <input
                    type="time"
                    aria-label={`Inicio ${p.name}`}
                    value={p.startTime}
                    onChange={(e) => setPeriods((ps) => ps.map((x, j) => (j === i ? { ...x, startTime: e.target.value } : x)))}
                    className="uecg-field w-28 font-bold"
                  />
                  <input
                    type="time"
                    aria-label={`Fin ${p.name}`}
                    value={p.endTime}
                    onChange={(e) => setPeriods((ps) => ps.map((x, j) => (j === i ? { ...x, endTime: e.target.value } : x)))}
                    className="uecg-field w-28 font-bold"
                  />
                </div>
              ))
            )}
            {overlapAt !== -1 && (
              <p role="alert" className="text-micro font-bold uppercase tracking-widest text-uecg-danger">
                {periods[overlapAt].name}: revisa las horas (se cruza o termina antes de empezar).
              </p>
            )}
          </fieldset>
        </>
      )}

      <div>
        <label htmlFor="season-notes" className={label}>Observaciones (opcional)</label>
        <SwissTextarea id="season-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={2} className="uecg-field w-full" />
      </div>

      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={!valid} loading={saving} loadingText="Guardando…">
          {editing ? 'Guardar cambios' : 'Registrar temporada'}
        </Button>
      </div>
    </form>
  )
}

// ─────────────────────────────── Aviso ───────────────────────────────

function NoticeForm({ season, sending, onCancel, onSend }: {
  season: CalendarSeason
  sending: boolean
  onCancel: () => void
  onSend: (notice: SeasonNotice) => void
}) {
  const [notice, setNotice] = useState<SeasonNotice | null>(null)
  useEffect(() => {
    CalendarSeasonsService.noticeDraft(season.id).then(setNotice).catch(() => setNotice({ title: SEASON_LABEL[season.type], message: '', roles: ['PADRE'] }))
  }, [season])

  if (!notice) return <div className="flex justify-center p-4"><Spinner size="md" className="text-uecg-blue" /></div>
  const toggle = (role: string) =>
    setNotice({ ...notice, roles: notice.roles.includes(role) ? notice.roles.filter((r) => r !== role) : [...notice.roles, role] })
  const valid = notice.title.trim() && notice.message.trim() && notice.roles.length > 0

  return (
    <div className="flex flex-col gap-3 border border-uecg-blue/40 bg-uecg-surface-tint p-3">
      <p className="text-micro font-black uppercase tracking-widest text-uecg-blue flex items-center gap-2">
        <BellRing className="w-4 h-4" /> Aviso a la comunidad
      </p>
      <div>
        <label htmlFor={`notice-title-${season.id}`} className={label}>Título</label>
        <input id={`notice-title-${season.id}`} value={notice.title} maxLength={100} onChange={(e) => setNotice({ ...notice, title: e.target.value })} className="uecg-field w-full font-bold" />
      </div>
      <div>
        <label htmlFor={`notice-msg-${season.id}`} className={label}>Mensaje</label>
        <SwissTextarea id={`notice-msg-${season.id}`} value={notice.message} maxLength={1000} rows={4} onChange={(e) => setNotice({ ...notice, message: e.target.value })} className="uecg-field w-full" />
      </div>
      <div className="flex flex-wrap gap-3">
        {AUDIENCES.map((a) => (
          <label key={a.role} className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray cursor-pointer">
            <input type="checkbox" checked={notice.roles.includes(a.role)} onChange={() => toggle(a.role)} className="h-4 w-4 accent-uecg-blue" />
            {a.label}
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button
          type="button"
          variant="primary"
          className="flex-1"
          disabled={!valid}
          loading={sending}
          loadingText="Enviando…"
          onClick={async () => {
            const ok = await confirm({
              title: '¿Enviar el aviso?',
              description: 'Llegará a la bandeja y como notificación al celular. No se puede deshacer.',
              confirmLabel: 'Enviar aviso',
            })
            if (ok) onSend({ title: notice.title.trim(), message: notice.message.trim(), roles: notice.roles })
          }}
        >
          Enviar aviso
        </Button>
      </div>
    </div>
  )
}

// ─────────────────────────────── Cajón ───────────────────────────────

export default function CalendarSeasonsDrawer({ isOpen, onClose, academicYear, canManage }: CalendarSeasonsDrawerProps) {
  const data = useCalendarSeasonsData(academicYear?.id, isOpen)
  const [tab, setTab] = useState('seasons')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CalendarSeason | null>(null)
  const [noticeFor, setNoticeFor] = useState<string | null>(null)

  const history = data.history

  // Al cerrar, el cajón vuelve a su estado inicial.
  const handleClose = () => {
    setFormOpen(false)
    setEditing(null)
    setNoticeFor(null)
    setTab('seasons')
    onClose()
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
  }

  const seasonsPanel = academicYear && (
    <div className="flex flex-col gap-4 pt-4">
      <SchoolDaysCard summary={data.summary} loading={data.isLoadingSummary} />

      {canManage && !formOpen && (
        <Button variant="primary" size="lg" onClick={() => setFormOpen(true)}>
          <Plus className="w-4 h-4" /> Nueva temporada
        </Button>
      )}

      {formOpen && (
        <SeasonForm
          key={editing?.id ?? 'new'}
          year={academicYear}
          editing={editing}
          saving={data.isSaving}
          onCancel={closeForm}
          onSubmit={async (form) => {
            const ok = await withReason((reason) =>
              data.saveSeason({
                id: editing?.id,
                payload: editing
                  ? { name: form.name, startDate: form.startDate, endDate: form.endDate, notes: form.notes, periods: form.type === 'WINTER_SCHEDULE' ? form.periods : undefined, reason }
                  : { ...form, academicYearId: academicYear.id, reason },
              }),
            )
            if (ok) closeForm()
          }}
        />
      )}

      {data.isLoading ? (
        <SkeletonList rows={3} label="Cargando temporadas" />
      ) : data.seasons.length === 0 ? (
        <p className="py-8 text-center text-caption font-black uppercase tracking-widest text-uecg-gray">Sin temporadas registradas</p>
      ) : (
        data.seasons.map((s) => (
          <article key={s.id} className="flex flex-col gap-2 border border-uecg-line bg-uecg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={SEASON_TONE[s.type]} icon={s.type === 'WINTER_SCHEDULE' ? <Snowflake className="w-3 h-3" /> : undefined}>
                    {SEASON_LABEL[s.type]}
                  </Badge>
                  {s.isActive && <Badge tone="success" dot>Vigente</Badge>}
                  {s.shift && <Badge>Turno {SHIFT_LABEL[s.shift]}</Badge>}
                </div>
                <p className="mt-1 truncate text-xs font-black uppercase tracking-wide text-uecg-dark">{s.name}</p>
                <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{range(s)}</p>
                {s.type === 'WINTER_SCHEDULE' && s.periods.length > 0 && (
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-blue">
                    Ingreso {s.periods[0].startTime} · Salida {s.periods[s.periods.length - 1].endTime}
                  </p>
                )}
                {s.lastNotifiedAt && (
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    Último aviso: {new Date(s.lastNotifiedAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                )}
              </div>
              {canManage && (
                <div className="flex shrink-0">
                  <Tooltip content={"Avisar a padres"}>
                    <button type="button" aria-label={`Avisar sobre ${s.name}`} onClick={() => setNoticeFor(noticeFor === s.id ? null : s.id)} className="p-2 text-uecg-gray hover:text-uecg-blue cursor-pointer">
                      <BellRing className="w-4 h-4" />
                    </button>
                  </Tooltip>
                  <Tooltip content={"Modificar"}>
                    <button type="button" aria-label={`Modificar ${s.name}`} onClick={() => { setEditing(s); setFormOpen(true) }} className="p-2 text-uecg-gray hover:text-uecg-blue cursor-pointer">
                      <Pencil className="w-4 h-4" />
                    </button>
                  </Tooltip>
                  <Tooltip content={"Eliminar"}>
                    <button
                      type="button"
                      aria-label={`Eliminar ${s.name}`}
                      disabled={data.isRemoving}
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar la temporada «${s.name}»?`,
                          description: 'Dejará de aplicarse. El cambio queda en el historial.',
                          tone: 'danger',
                          confirmLabel: 'Eliminar temporada',
                        })
                        if (ok) await withReason((reason) => data.removeSeason({ id: s.id, reason }))
                      }}
                      className="p-2 text-uecg-gray hover:text-red-600 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                </div>
              )}
            </div>
            {noticeFor === s.id && (
              <NoticeForm
                season={s}
                sending={data.isNotifying}
                onCancel={() => setNoticeFor(null)}
                onSend={async (notice) => {
                  try {
                    await data.notifySeason({ id: s.id, notice })
                    setNoticeFor(null)
                  } catch {
                    /* el hook ya mostró el error */
                  }
                }}
              />
            )}
          </article>
        ))
      )}
    </div>
  )

  const historyPanel = (
    <div className="flex flex-col gap-2 pt-4">
      {data.isLoadingHistory ? (
        <SkeletonList rows={3} badge={false} label="Cargando historial de cambios" />
      ) : history.length === 0 ? (
        <p className="py-8 text-center text-caption font-black uppercase tracking-widest text-uecg-gray">Sin cambios registrados</p>
      ) : (
        history.map((h) => {
          const snap = (h.after ?? h.before ?? {}) as { name?: string; title?: string; startDate?: string; endDate?: string | null; recipients?: number }
          return (
            <div key={h.id} className="border-l-2 border-uecg-blue bg-uecg-card px-3 py-2">
              <p className="text-xs font-black uppercase tracking-wide text-uecg-dark">
                {ACTION_LABEL[h.action]} · {snap.name ?? snap.title ?? 'Temporada'}
              </p>
              <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                {h.user.fullName} · {new Date(h.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
              </p>
              {snap.startDate && (
                <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{range({ startDate: snap.startDate, endDate: snap.endDate ?? null })}</p>
              )}
              {h.action === 'NOTIFIED' && snap.recipients !== undefined && (
                <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{snap.recipients} destinatarios</p>
              )}
              {h.reason && <p className="mt-1 text-xs text-uecg-text">Motivo: {h.reason}</p>}
            </div>
          )
        })
      )}
    </div>
  )

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={handleClose}
      title={`Temporadas ${academicYear?.year ?? ''}`}
      kicker="Calendario Escolar"
      icon={<CalendarRange className="w-5 h-5 text-white" />}
      headerVariant="dark"
      isSubmitting={data.isSaving || data.isRemoving || data.isNotifying}
      maxWidth="max-w-[560px]"
    >
      <DrawerBody className="flex flex-col gap-2">
        <p className="text-micro font-bold uppercase tracking-widest leading-relaxed text-uecg-gray bg-uecg-surface border border-uecg-line p-3">
          En descanso pedagógico y suspensiones no se toma asistencia ni cuentan como día lectivo. El horario de invierno cambia
          las horas de ingreso, atrasos y el PDF de horarios mientras está vigente.
        </p>
        <Tabs
          value={tab}
          onValueChange={setTab}
          stretch
          aria-label="Temporadas"
          items={[
            { value: 'seasons', label: 'Temporadas', icon: <CalendarRange className="w-4 h-4" /> },
            { value: 'history', label: 'Historial', icon: <History className="w-4 h-4" />, badge: history.length || undefined },
          ]}
          panels={{ seasons: seasonsPanel, history: historyPanel }}
        />
      </DrawerBody>
    </DrawerShell>
  )
}
