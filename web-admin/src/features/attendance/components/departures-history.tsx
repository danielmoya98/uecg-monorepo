import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouteContext } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  Calendar,
  CheckCircle2,
  Compass,
  DoorOpen,
  FileBadge,
  History,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Ticket,
  XCircle,
} from 'lucide-react'
import { Badge, Button, Spinner, SwissEmptyState, SwissPagination, Tabs, prompt, type BadgeTone, DateField, SwissTableContainer } from '@/shared/ui'
import { boliviaToday } from '@/shared/utils/bolivia-date'
import { DeparturesService } from '../api/departures.service'
import { VisitorsService } from '../api/visitors.service'
import { VisitorsTable } from './visitors-table'
import type { DayPass, DepartureType, PassStatus } from '../types/departures.types'
import { AnimatedNumber } from '@/shared/ui/animated-number'
import { apiErrorMessage } from '@/shared/api/api-error'

const timeOf = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/La_Paz' }) : '—'

type Section = 'departures' | 'visitors' | 'passes' | 'hallway'

/**
 * Centro de Portería para Dirección: salidas del día, visitantes, pases temporales vigentes
 * (con anulación) y controles de pasillo. Los datos los registra el portero en la app.
 */
export const DeparturesHistory = () => {
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canManagePasses = can('manage:all', 'Departure')
  const [date, setDate] = useState(boliviaToday())
  const [section, setSection] = useState<Section>('departures')
  const qc = useQueryClient()

  const summary = useQuery({
    queryKey: ['porteria', 'summary', date],
    queryFn: () => DeparturesService.getSummary(date),
  })

  const visitors = useQuery({
    queryKey: ['porteria', 'visitors', date],
    queryFn: () => VisitorsService.list(date),
  })

  const refreshAll = () => qc.invalidateQueries({ queryKey: ['porteria'] })

  const sections: { id: Section; label: string; icon: typeof History; badge?: number; hidden?: boolean }[] = [
    { id: 'departures', label: 'Salidas', icon: LogOut, badge: summary.data?.total },
    { id: 'visitors', label: 'Visitantes', icon: DoorOpen, badge: visitors.data?.total },
    { id: 'passes', label: 'Pases del día', icon: Ticket, badge: summary.data?.activeTemporaryPasses, hidden: !canManagePasses },
    { id: 'hallway', label: 'Controles de pasillo', icon: Compass, badge: summary.data?.hallwayChecks },
  ]

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in duration-300">
      {/* Encabezado y filtro de día */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-white border border-uecg-line shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-uecg-blue/10 flex items-center justify-center text-uecg-blue border border-uecg-blue/20">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-uecg-dark">Portería</h2>
            <p className="text-caption font-bold text-uecg-gray tracking-wide">
              Salidas, visitantes, pases temporales y controles de pasillo que registra el portero en la app.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 border border-uecg-line px-3 py-1.5 bg-gray-50 text-xs">
            <Calendar className="w-4 h-4 text-uecg-gray" />
            <span className="sr-only">Día a consultar</span>
            <DateField
              value={date}
              max={boliviaToday()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="bg-transparent font-bold text-uecg-dark focus:outline-none"
            />
          </label>
          <Button
            variant="secondary"
            size="sm"
            onClick={refreshAll}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${summary.isFetching ? 'animate-spin' : ''}`} />}
          >
            Actualizar
          </Button>
        </div>
      </div>

      {/* Resumen del día */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Salidas" value={summary.data?.total} />
        <Stat label="Con tutor" value={summary.data?.byType.TUTOR_PICKUP} />
        <Stat label="Con pase" value={summary.data?.byType.TEMPORARY_PASS} />
        <Stat label="Autónomas" value={summary.data?.byType.AUTONOMOUS} />
        <Stat
          label="Pasillo sin pase"
          value={summary.data?.hallwayWithoutPass}
          tone={summary.data?.hallwayWithoutPass ? 'danger' : 'default'}
        />
      </div>

      {/* Secciones */}
      <div className="bg-white border border-uecg-line shadow-sm">
        <Tabs
          aria-label="Secciones de portería"
          value={section}
          onValueChange={(v) => setSection(v as Section)}
          items={sections
            .filter((s) => !s.hidden)
            .map((s) => ({ value: s.id, label: s.label, icon: <s.icon className="w-4 h-4" />, badge: s.badge }))}
        />
        <div className="p-0">
          {section === 'departures' && <DeparturesTable date={date} />}
          {section === 'visitors' && (
            <VisitorsTable date={date} isToday={date === boliviaToday()} canRecord={canManagePasses || can('create:any', 'Departure')} />
          )}
          {section === 'passes' && canManagePasses && <PassesTable date={date} />}
          {section === 'hallway' && <HallwayTable date={date} />}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, tone = 'default' }: { label: string; value?: number; tone?: 'default' | 'danger' }) {
  return (
    <div className="bg-uecg-card border border-uecg-line p-4 shadow-uecg">
      <span className="block text-micro font-black uppercase tracking-widest text-uecg-gray">{label}</span>
      <span className={`block text-2xl font-black mt-1 tabular-nums ${tone === 'danger' ? 'text-uecg-danger' : 'text-uecg-text'}`}>
        {value === undefined ? '—' : <AnimatedNumber value={value} />}
      </span>
    </div>
  )
}

const DEPARTURE_BADGE: Record<DepartureType, { label: string; tone: BadgeTone; icon: typeof History }> = {
  TUTOR_PICKUP: { label: 'Tutor', tone: 'success', icon: CheckCircle2 },
  TEMPORARY_PASS: { label: 'Pase temporal', tone: 'warning', icon: FileBadge },
  AUTONOMOUS: { label: 'Autónomo', tone: 'brand', icon: Sparkles },
  AUTHORIZED_EARLY_LEAVE: { label: 'Salida anticipada', tone: 'info', icon: LogOut },
}

function Loading({ cols, text }: { cols: number; text: string }) {
  return (
    <tr>
      <td colSpan={cols} className="py-12 text-center text-uecg-gray text-xs" role="status">
        <Spinner size="lg" label="" className="mx-auto mb-2 text-uecg-blue" />
        {text}
      </td>
    </tr>
  )
}

function DeparturesTable({ date }: { date: string }) {
  const [page, setPage] = useState(1)
  const limit = 30
  const q = useQuery({
    queryKey: ['porteria', 'departures', date, page],
    queryFn: () => DeparturesService.getHistory({ date, page, limit }),
  })
  const rows = q.data?.items ?? []

  if (!q.isLoading && rows.length === 0) {
    return <SwissEmptyState icon={LogOut} title="Sin salidas" description="No se registraron salidas en el día seleccionado." className="m-6" />
  }

  return (
    <>
      <SwissTableContainer flush>
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50 border-b border-uecg-line text-micro font-black uppercase tracking-wider text-uecg-gray">
            <tr>
              <th className="py-3 px-4">Hora</th>
              <th className="py-3 px-4">Estudiante</th>
              <th className="py-3 px-4">Curso</th>
              <th className="py-3 px-4">Modalidad</th>
              <th className="py-3 px-4">Retirado por</th>
              <th className="py-3 px-4">Verificó</th>
              <th className="py-3 px-4">Aviso</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-uecg-line font-medium text-uecg-dark">
            {q.isLoading ? (
              <Loading cols={7} text="Cargando salidas..." />
            ) : (
              rows.map((r) => {
                const badge = DEPARTURE_BADGE[r.departureType] ?? DEPARTURE_BADGE.TUTOR_PICKUP
                return (
                  <tr key={r.id} className="hover:bg-gray-50/80">
                    <td className="py-3 px-4 tabular-nums font-bold whitespace-nowrap">{timeOf(r.timestamp)}</td>
                    <td className="py-3 px-4">
                      <div className="font-black">{r.studentName}</div>
                      {r.rudeCode && <div className="text-micro text-uecg-gray tabular-nums">RUDE {r.rudeCode}</div>}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-caption font-bold text-uecg-blue">{r.classroom}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <Badge tone={badge.tone} icon={<badge.icon className="w-3 h-3" />}>{badge.label}</Badge>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{r.pickedUpByName}</div>
                      <div className="text-micro text-uecg-gray">
                        {r.relationship}
                        {r.pickedUpByCi ? ` · C.I. ${r.pickedUpByCi}` : ''}
                      </div>
                      {r.notes && <div className="text-micro text-uecg-gray italic mt-0.5">{r.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-caption">{r.verifiedBy}</td>
                    <td className="py-3 px-4 text-caption text-uecg-gray">
                      {r.crossNotifiedCount > 0 ? `Push a ${r.crossNotifiedCount}` : 'Bandeja de la app'}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </SwissTableContainer>
      {(q.data?.totalPages ?? 1) > 1 && (
        <div className="p-4 border-t border-uecg-line">
          <SwissPagination page={page} totalPages={q.data?.totalPages ?? 1} totalItems={q.data?.total} itemLabel="salidas" onPageChange={setPage} />
        </div>
      )}
    </>
  )
}

const PASS_STATUS: Record<PassStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Vigente', tone: 'success' },
  USED: { label: 'Usado', tone: 'info' },
  EXPIRED: { label: 'Vencido', tone: 'neutral' },
  CANCELLED: { label: 'Anulado', tone: 'danger' },
}

function PassesTable({ date }: { date: string }) {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<PassStatus | 'ALL'>('ALL')
  const q = useQuery({
    queryKey: ['porteria', 'passes', date],
    queryFn: () => DeparturesService.getDayPasses(date),
  })
  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => DeparturesService.cancelPass(id, reason),
    onSuccess: () => {
      toast.success('Pase anulado. Se avisó al tutor.')
      qc.invalidateQueries({ queryKey: ['porteria'] })
    },
    onError: (e: unknown) => {
      toast.error(apiErrorMessage(e, 'No se pudo anular el pase'))
    },
  })

  const askCancel = async (p: DayPass) => {
    const reason = await prompt({
      title: 'Anular pase temporal',
      description: `${p.authorizedPersonName} ya no podrá retirar a ${p.studentName} con este QR. Se avisará al tutor.`,
      label: 'Motivo (opcional, lo verá el tutor)',
      placeholder: 'Ej. el tutor llamó para cancelar',
      maxLength: 150,
      tone: 'danger',
      confirmLabel: 'Anular pase',
    })
    if (reason === null) return
    cancel.mutate({ id: p.id, reason: reason || undefined })
  }

  const items = (q.data?.items ?? []).filter((p) => filter === 'ALL' || p.status === filter)
  const counts = q.data?.counts

  return (
    <div>
      <div className="flex flex-wrap gap-2 p-4 border-b border-uecg-line">
        {(['ALL', 'ACTIVE', 'USED', 'EXPIRED', 'CANCELLED'] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-micro font-black uppercase tracking-wider border ${
              filter === f ? 'bg-uecg-blue text-white border-uecg-blue' : 'border-uecg-line text-uecg-gray hover:text-uecg-dark'
            }`}
          >
            {f === 'ALL' ? 'Todos' : PASS_STATUS[f].label}
            {counts && f !== 'ALL' ? ` · ${counts[f] ?? 0}` : ''}
          </button>
        ))}
      </div>
      {!q.isLoading && items.length === 0 ? (
        <SwissEmptyState icon={Ticket} title="Sin pases" description="No hay pases temporales para el día y filtro seleccionados." className="m-6" />
      ) : (
        <SwissTableContainer flush>
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-uecg-line text-micro font-black uppercase tracking-wider text-uecg-gray">
              <tr>
                <th className="py-3 px-4">Vence</th>
                <th className="py-3 px-4">Estudiante</th>
                <th className="py-3 px-4">Autorizado</th>
                <th className="py-3 px-4">Solicitó</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-uecg-line font-medium text-uecg-dark">
              {q.isLoading ? (
                <Loading cols={6} text="Cargando pases..." />
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/80">
                    <td className="py-3 px-4 tabular-nums font-bold whitespace-nowrap">{timeOf(p.validUntil)}</td>
                    <td className="py-3 px-4">
                      <div className="font-black">{p.studentName}</div>
                      <div className="text-micro text-uecg-blue font-bold">{p.classroom}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{p.authorizedPersonName}</div>
                      <div className="text-micro text-uecg-gray">
                        {p.relationship} · C.I. {p.authorizedPersonCi}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-caption">{p.requestedBy}</td>
                    <td className="py-3 px-4">
                      <Badge tone={PASS_STATUS[p.status].tone}>{PASS_STATUS[p.status].label}</Badge>
                      {p.status === 'USED' && (
                        <div className="text-micro text-uecg-gray mt-1">
                          {timeOf(p.usedAt)}
                          {p.verifiedBy ? ` · ${p.verifiedBy}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {p.status === 'ACTIVE' ? (
                        <Button
                          variant="danger-outline"
                          size="sm"
                          onClick={() => askCancel(p)}
                          disabled={cancel.isPending}
                          aria-label={`Anular pase de ${p.authorizedPersonName}`}
                          leftIcon={<XCircle className="w-3.5 h-3.5" />}
                        >
                          Anular
                        </Button>
                      ) : (
                        <span className="text-micro text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </SwissTableContainer>
      )}
    </div>
  )
}

function HallwayTable({ date }: { date: string }) {
  const [page, setPage] = useState(1)
  const [onlyWithoutPass, setOnlyWithoutPass] = useState(false)
  const q = useQuery({
    queryKey: ['porteria', 'hallway', date, page, onlyWithoutPass],
    queryFn: () => DeparturesService.getHallwayChecks({ date, page, limit: 30, withoutPass: onlyWithoutPass }),
  })
  const rows = q.data?.items ?? []

  return (
    <div>
      <div className="flex items-center justify-between gap-3 p-4 border-b border-uecg-line">
        <label className="flex items-center gap-2 text-caption font-bold text-uecg-dark cursor-pointer">
          <input
            type="checkbox"
            checked={onlyWithoutPass}
            onChange={(e) => {
              setOnlyWithoutPass(e.target.checked)
              setPage(1)
            }}
          />
          Solo estudiantes sin pase de pasillo
        </label>
        <span className="text-micro font-black uppercase tracking-wider text-uecg-gray">{q.data?.total ?? 0} controles</span>
      </div>
      {!q.isLoading && rows.length === 0 ? (
        <SwissEmptyState icon={Compass} title="Sin controles" description="No se registraron controles de pasillo en el día seleccionado." className="m-6" />
      ) : (
        <SwissTableContainer flush>
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-uecg-line text-micro font-black uppercase tracking-wider text-uecg-gray">
              <tr>
                <th className="py-3 px-4">Hora</th>
                <th className="py-3 px-4">Estudiante</th>
                <th className="py-3 px-4">Debía estar en</th>
                <th className="py-3 px-4">Resultado</th>
                <th className="py-3 px-4">Inspector</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-uecg-line font-medium text-uecg-dark">
              {q.isLoading ? (
                <Loading cols={5} text="Cargando controles..." />
              ) : (
                rows.map((r) => {
                  const noClass = !r.expectedSubject || r.expectedSubject.toLowerCase().startsWith('sin asignatura')
                  return (
                    <tr key={r.id} className="hover:bg-gray-50/80">
                      <td className="py-3 px-4 tabular-nums font-bold whitespace-nowrap">{timeOf(r.timestamp)}</td>
                      <td className="py-3 px-4">
                        <div className="font-black">{r.studentName}</div>
                        <div className="text-micro text-uecg-blue font-bold">{r.classroom}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold">{r.expectedSubject ?? '—'}</div>
                        <div className="text-micro text-uecg-gray">{r.expectedTeacher ?? ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        {r.hasHallwayPass ? (
                          <Badge tone="success">Con pase</Badge>
                        ) : noClass ? (
                          <Badge tone="neutral">Sin clase</Badge>
                        ) : (
                          <Badge tone="danger" icon={<ShieldAlert className="w-3 h-3" />}>Fuera de clase</Badge>
                        )}
                        {r.reason && <div className="text-micro text-uecg-gray mt-1">{r.reason}</div>}
                      </td>
                      <td className="py-3 px-4 text-caption">{r.inspector}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </SwissTableContainer>
      )}
      {(q.data?.totalPages ?? 1) > 1 && (
        <div className="p-4 border-t border-uecg-line">
          <SwissPagination page={page} totalPages={q.data?.totalPages ?? 1} totalItems={q.data?.total} itemLabel="controles" onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}
