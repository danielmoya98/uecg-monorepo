import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Eye, ListChecks, TriangleAlert } from 'lucide-react'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import { matchesWords } from '@/shared/lib/search'
import { sortRows } from '@/shared/lib/table-sort'
import {
  Badge, FilterChips, PageHeader, RowActions, SkeletonTableRows, SortTh, SwissEmptyState, SwissSearchInput, SwissSelect,
  SwissTableContainer, Tabs,
} from '@/shared/ui'
import { TeacherComplianceService } from '../api/teacher-compliance.service'
import type { TeacherCompliance } from '../types/teacher-compliance.types'
import { ComplianceDrawer } from './compliance-drawer'

const FILTERS = { tab: 'review', reason: '' }
const STICKY = ['tab'] as const
const NONE: TeacherCompliance[] = []
const TRIMESTERS: Record<string, string> = {
  PRIMER_TRIMESTRE: 'primer trimestre',
  SEGUNDO_TRIMESTRE: 'segundo trimestre',
  TERCER_TRIMESTRE: 'tercer trimestre',
}
const overdue = (t: TeacherCompliance) => t.grades.pending.filter((g) => g.overdue).reduce((n, g) => n + g.missing, 0)
const missingGrades = (t: TeacherCompliance) => t.grades.expected - t.grades.published
const REASONS: Record<string, { label: string; test: (t: TeacherCompliance) => boolean }> = {
  today: { label: 'Asistencia de hoy', test: (t) => t.attendance.todayMissed > 0 },
  recent: { label: 'Asistencia de días anteriores', test: (t) => t.attendance.missed.length > t.attendance.todayMissed },
  grades: { label: 'Notas atrasadas', test: (t) => overdue(t) > 0 },
}
const needsReview = (t: TeacherCompliance) => t.attendance.missed.length > 0 || overdue(t) > 0

const SORT_COLUMNS = { teacher: 'Docente', today: 'Hoy', recent: 'Últimos días', grades: 'Notas' }
// Primero quien más debe.
const SORT_KEYS = {
  teacher: (t: TeacherCompliance) => t.fullName,
  today: (t: TeacherCompliance) => -t.attendance.todayMissed,
  recent: (t: TeacherCompliance) => -t.attendance.missed.length,
  grades: (t: TeacherCompliance) => -missingGrades(t),
}
const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'

export function TeacherCompliancePage() {
  const list = useUrlFilters(FILTERS, STICKY)
  const { reason } = list.values
  const tab = list.values.tab === 'ok' ? 'ok' : 'review'
  const [openId, setOpenId] = useState<string | null>(null)
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['teacher-compliance'],
    queryFn: TeacherComplianceService.list,
    staleTime: 60_000,
  })
  const teachers = data?.teachers ?? NONE
  const review = teachers.filter(needsReview).length
  const inTab = teachers.filter((t) => needsReview(t) === (tab === 'review'))
  const rows = sortRows(
    inTab.filter((t) => (!reason || REASONS[reason]?.test(t)) && (!list.q || matchesWords(t.fullName, list.q))),
    list.sort.value,
    SORT_KEYS,
  )
  const trimester = TRIMESTERS[data?.trimester?.name ?? ''] ?? ''

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Cumplimiento docente"
        description="Quién dejó clases sin asistencia y quién no terminó de publicar sus notas. Los docentes no ven esta página."
      />

      <Tabs
        aria-label="Estado de los docentes"
        value={tab}
        onValueChange={(next) => list.set({ tab: next, reason: '' })}
        items={[
          { value: 'review', label: 'Por revisar', icon: <TriangleAlert className="w-4 h-4" />, badge: review },
          { value: 'ok', label: 'Al día', icon: <CheckCircle2 className="w-4 h-4" />, badge: teachers.length - review },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className={tab === 'review' ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar por docente..." />
        </div>
        {tab === 'review' && (
          <SwissSelect
            value={reason}
            onChange={(v) => list.set({ reason: v })}
            options={[{ id: '', label: 'Todos los motivos' }, ...Object.entries(REASONS).map(([id, r]) => ({ id, label: r.label }))]}
            placeholder="Todos los motivos"
          />
        )}
      </div>

      <FilterChips
        total={rows.length}
        entity={['docente', 'docentes']}
        isFetching={isPending}
        onClearAll={list.clear}
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          reason && { key: 'reason', label: 'Motivo', value: REASONS[reason]?.label ?? 'Otro', onRemove: () => list.set({ reason: '' }) },
        ]}
      />

      <SwissTableContainer viewId="teacher-compliance" fixedColumns={['Docente']} sort={list.sort} sortColumns={SORT_COLUMNS} isPending={isPending} isFetching={isFetching}>
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-uecg-line bg-uecg-surface">
              <SortTh sort={list.sort} column="teacher" className={TH}>Docente</SortTh>
              <SortTh sort={list.sort} column="today" className={TH}>Asistencia hoy</SortTh>
              <SortTh sort={list.sort} column="recent" className={TH}>Últimos {data?.windowDays ?? 14} días</SortTh>
              <SortTh sort={list.sort} column="grades" className={TH}>Notas{trimester && ` · ${trimester}`}</SortTh>
              <th scope="col" className={`${TH} w-24 text-center`}>Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-uecg-line">
            {isPending ? (
              <SkeletonTableRows rows={6} columns={5} />
            ) : isError || rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-0">
                  {isError ? (
                    <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
                  ) : list.isFiltered && inTab.length > 0 ? (
                    <SwissEmptyState variant="no-results" onClearFilters={list.clear} />
                  ) : teachers.length === 0 ? (
                    <SwissEmptyState icon={ListChecks} title="Todavía no hay docentes con materias" description="Asigna las materias de la gestión activa en «Carga Horaria»." />
                  ) : tab === 'review' ? (
                    <SwissEmptyState icon={CheckCircle2} title="Todos los docentes están al día" description="Si falta tomar asistencia o se atrasan las notas, aparecerá aquí." />
                  ) : (
                    <SwissEmptyState icon={TriangleAlert} title="Ningún docente está al día" description="Revisa la pestaña «Por revisar»." />
                  )}
                </td>
              </tr>
            ) : (
              rows.map((t) => (
                <tr key={t.teacherId} className="transition-colors hover:bg-uecg-surface/60">
                  <td className="px-4 py-3 text-xs font-black text-uecg-text">{t.fullName}</td>
                  <td className="px-4 py-3 text-xs">
                    <TodayCell teacher={t} noClasses={data?.noClassesToday ?? null} />
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-uecg-text">
                    {t.attendance.expected === 0 ? (
                      <span className="text-uecg-gray">Sin clases</span>
                    ) : t.attendance.missed.length === 0 ? (
                      'Todas con asistencia'
                    ) : (
                      `${t.attendance.missed.length} de ${t.attendance.expected} sin asistencia`
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    <GradesCell teacher={t} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <RowActions
                      name={t.fullName}
                      primary={[{ label: 'Ver detalle', icon: <Eye className="w-4 h-4" />, onSelect: () => setOpenId(t.teacherId) }]}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </SwissTableContainer>

      <ComplianceDrawer
        teacher={teachers.find((t) => t.teacherId === openId) ?? null}
        windowDays={data?.windowDays ?? 14}
        trimester={trimester}
        onClose={() => setOpenId(null)}
      />
    </div>
  )
}

function TodayCell({ teacher, noClasses }: { teacher: TeacherCompliance; noClasses: string | null }) {
  const { todayExpected, todayMissed } = teacher.attendance
  if (noClasses) return <span className="text-uecg-gray">{noClasses}</span>
  if (todayExpected === 0) return <span className="text-uecg-gray">Sin clases terminadas</span>
  if (todayMissed === 0) return <Badge tone="success">Registrada</Badge>
  return <Badge tone="danger">Falta en {todayMissed} de {todayExpected}</Badge>
}

function GradesCell({ teacher }: { teacher: TeacherCompliance }) {
  const { expected, published } = teacher.grades
  if (expected === 0) return <span className="text-uecg-gray">No corresponde</span>
  const late = overdue(teacher)
  const missing = missingGrades(teacher)
  return (
    <div className="flex flex-wrap items-center gap-2 text-uecg-text">
      {missing === 0 ? 'Completas' : `${published} de ${expected} publicadas`}
      {late > 0 && <Badge tone="danger">{late} atrasadas</Badge>}
    </div>
  )
}
