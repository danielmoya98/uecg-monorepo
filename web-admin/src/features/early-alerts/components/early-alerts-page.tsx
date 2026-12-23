import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouteContext } from '@tanstack/react-router'
import { BellRing, CheckCircle2, Eye, SlidersHorizontal } from 'lucide-react'
import { classroomCode, classroomLabel } from '@/features/discipline/lib/classroom-label'
import { canSeeObservations } from '@/features/student-observations'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import { matchesWords } from '@/shared/lib/search'
import { sortRows } from '@/shared/lib/table-sort'
import {
  Badge, FilterChips, LevelBadge, PageHeader, PageHeaderButton, RowActions, SkeletonTableRows, SortTh, SwissEmptyState,
  SwissSearchInput, SwissSelect, SwissTableContainer, Tabs,
} from '@/shared/ui'
import { EarlyAlertsService } from '../api/early-alerts.service'
import { REASON_LABELS } from '../lib/reasons'
import type { ReasonType, StudentAlert } from '../types/early-alerts.types'
import { AlertDrawer } from './alert-drawer'
import { RulesDrawer } from './rules-drawer'

const FILTERS = { tab: 'pending', classroom: '', reason: '', urgency: '' }
const STICKY = ['tab'] as const
const NONE: StudentAlert[] = []
const SORT_COLUMNS = { student: 'Estudiante', course: 'Curso', urgency: 'Prioridad' }
const SORT_KEYS = {
  student: (a: StudentAlert) => a.fullName,
  course: (a: StudentAlert) => `${a.classroom.level} ${classroomCode(a.classroom)}`,
  urgency: (a: StudentAlert) => (a.level === 'URGENT' ? 0 : 1),
}
const URGENCY = { URGENT: 'Urgente', WATCH: 'En observación' }
const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'

export function EarlyAlertsPage() {
  const { can } = useRouteContext({ from: '/_authenticated' })
  const list = useUrlFilters(FILTERS, STICKY)
  const { classroom, reason, urgency } = list.values
  const tab = list.values.tab === 'attended' ? 'attended' : 'pending'
  const [openId, setOpenId] = useState<string | null>(null)
  const [rulesOpen, setRulesOpen] = useState(false)
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['early-alerts'],
    queryFn: EarlyAlertsService.list,
    staleTime: 60_000,
  })
  const alerts = data?.alerts ?? NONE

  const classrooms = useMemo(
    () =>
      [...new Map(alerts.map((a) => [a.classroom.id, classroomLabel(a.classroom)]))]
        .map(([id, label]) => ({ id, label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es')),
    [alerts],
  )
  const reasons = (Object.keys(REASON_LABELS) as ReasonType[]).filter((t) =>
    t === 'ABSENCES' ? data?.sources.attendance : t === 'SERIOUS_FAULT' ? data?.sources.conduct : data?.sources.grades,
  )
  const inTab = alerts.filter((a) => a.attended === (tab === 'attended'))
  const rows = sortRows(
    inTab.filter(
      (a) =>
        (!classroom || a.classroom.id === classroom) &&
        (!reason || a.reasons.some((r) => r.type === reason)) &&
        (!urgency || a.level === urgency) &&
        (!list.q || matchesWords(a.fullName, list.q)),
    ),
    list.sort.value,
    SORT_KEYS,
  )
  const pending = alerts.filter((a) => !a.attended).length

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Alertas tempranas"
        description="Estudiantes que pueden necesitar ayuda, según sus notas, faltas y conducta. La familia no recibe ningún aviso."
      >
        {(can('manage:all', 'Institution') || can('manage:all', 'all')) && (
          <PageHeaderButton variant="secondary" icon={SlidersHorizontal} onClick={() => setRulesOpen(true)} disabled={!data}>
            Ajustar reglas
          </PageHeaderButton>
        )}
      </PageHeader>

      <Tabs
        aria-label="Estado de las alertas"
        value={tab}
        onValueChange={(next) => list.set({ tab: next })}
        items={[
          { value: 'pending', label: 'Por atender', icon: <BellRing className="w-4 h-4" />, badge: pending },
          { value: 'attended', label: 'Atendidas', icon: <CheckCircle2 className="w-4 h-4" />, badge: alerts.length - pending },
        ]}
      />

      <div className="flex flex-col gap-3">
        <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar por estudiante..." />
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
          <SwissSelect
            value={classroom}
            onChange={(v) => list.set({ classroom: v })}
            options={[{ id: '', label: 'Todos los cursos' }, ...classrooms]}
            placeholder="Todos los cursos"
          />
          <SwissSelect
            value={reason}
            onChange={(v) => list.set({ reason: v })}
            options={[{ id: '', label: 'Todos los motivos' }, ...reasons.map((id) => ({ id, label: REASON_LABELS[id] }))]}
            placeholder="Todos los motivos"
          />
          <SwissSelect
            value={urgency}
            onChange={(v) => list.set({ urgency: v })}
            options={[{ id: '', label: 'Toda prioridad' }, ...Object.entries(URGENCY).map(([id, label]) => ({ id, label }))]}
            placeholder="Toda prioridad"
          />
        </div>
      </div>

      <FilterChips
        total={rows.length}
        entity={['alerta', 'alertas']}
        isFetching={isPending}
        onClearAll={list.clear}
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          classroom && {
            key: 'classroom',
            label: 'Curso',
            value: classrooms.find((c) => c.id === classroom)?.label ?? 'Otro curso',
            onRemove: () => list.set({ classroom: '' }),
          },
          reason && {
            key: 'reason',
            label: 'Motivo',
            value: REASON_LABELS[reason as ReasonType] ?? 'Otro',
            onRemove: () => list.set({ reason: '' }),
          },
          urgency && {
            key: 'urgency',
            label: 'Prioridad',
            value: URGENCY[urgency as keyof typeof URGENCY] ?? 'Otra',
            onRemove: () => list.set({ urgency: '' }),
          },
        ]}
      />

      <SwissTableContainer viewId="early-alerts" fixedColumns={['Motivos']} sort={list.sort} sortColumns={SORT_COLUMNS} isPending={isPending} isFetching={isFetching}>
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-uecg-line bg-uecg-surface">
              <SortTh sort={list.sort} column="student" className={TH}>Estudiante</SortTh>
              <SortTh sort={list.sort} column="course" className={TH}>Curso</SortTh>
              <SortTh sort={list.sort} column="urgency" className={TH}>Prioridad</SortTh>
              <th scope="col" className={TH}>Motivos</th>
              <th scope="col" className={TH}>Último seguimiento</th>
              <th scope="col" className={`${TH} w-24 text-center`}>Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-uecg-line">
            {isPending ? (
              <SkeletonTableRows rows={6} columns={6} />
            ) : isError || rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-0">
                  {isError ? (
                    <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
                  ) : list.isFiltered && inTab.length > 0 ? (
                    <SwissEmptyState variant="no-results" onClearFilters={list.clear} />
                  ) : tab === 'pending' ? (
                    <SwissEmptyState icon={CheckCircle2} title="No hay alertas por atender" description="Cuando un estudiante cumpla alguna regla, aparecerá aquí." />
                  ) : (
                    <SwissEmptyState icon={BellRing} title="Todavía no hay alertas atendidas" description="Al guardar un seguimiento, la alerta pasa a esta lista." />
                  )}
                </td>
              </tr>
            ) : (
              rows.map((a) => {
                const last = a.followUps[0]
                return (
                  <tr key={a.enrollmentId} className="transition-colors hover:bg-uecg-surface/60">
                    <td className="px-4 py-3 text-xs font-black text-uecg-text">{a.fullName}</td>
                    <td className="px-4 py-3">
                      <LevelBadge level={a.classroom.level}>{classroomLabel(a.classroom)}</LevelBadge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={a.level === 'URGENT' ? 'danger' : 'warning'}>{URGENCY[a.level]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <ul className="flex flex-col gap-0.5 text-xs text-uecg-text">
                        {a.reasons.map((r) => (
                          <li key={r.type}>{r.text}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="max-w-56 px-4 py-3 text-caption text-uecg-gray">
                      {last ? (
                        <>
                          <span className="line-clamp-2 text-uecg-text">{last.note}</span>
                          {new Date(last.createdAt).toLocaleDateString('es-BO', { dateStyle: 'medium' })}
                        </>
                      ) : (
                        'Ninguno'
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <RowActions
                        name={a.fullName}
                        primary={[{ label: 'Ver y atender', icon: <Eye className="w-4 h-4" />, onSelect: () => setOpenId(a.enrollmentId) }]}
                      />
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </SwissTableContainer>

      <AlertDrawer
        alert={alerts.find((a) => a.enrollmentId === openId) ?? null}
        seesObservations={canSeeObservations(can)}
        onClose={() => setOpenId(null)}
      />
      <RulesDrawer isOpen={rulesOpen} onClose={() => setRulesOpen(false)} rules={data?.rules} />
    </div>
  )
}
