import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CheckCircle2, NotebookPen, PenTool } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { passingGap } from '@/features/grades/utils/passing-gap'
import { ObservationsDrawer, type ObservationTarget } from '@/features/student-observations'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import { matchesWords } from '@/shared/lib/search'
import { sortRows } from '@/shared/lib/table-sort'
import {
  Badge, FilterChips, PageHeader, RowActions, SkeletonTableRows, SortTh, SwissEmptyState, SwissSearchInput, SwissSelect,
  SwissTableContainer,
} from '@/shared/ui'
import { EarlyAlertsService } from '../api/early-alerts.service'
import { REASON_LABELS } from '../lib/reasons'
import type { ReasonType, SubjectRisk } from '../types/early-alerts.types'

const FILTERS = { assignment: '', reason: '' }
const REASONS: ReasonType[] = ['FAILING', 'GRADE_DROP', 'ABSENCES']
const lastScore = (r: SubjectRisk) => r.scores.findLast((s) => s !== null) ?? null
const SORT_KEYS = {
  student: (r: SubjectRisk) => r.fullName,
  subject: (r: SubjectRisk) => `${r.subject} ${classroomLabel(r.classroom)}`,
  score: lastScore,
}
const SORT_COLUMNS = { student: 'Estudiante', subject: 'Materia', score: 'Última nota' }
const NONE: SubjectRisk[] = []
const COLUMNS = 6
const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'

/** Lo que le falta para el año, contando desde el último trimestre con nota. */
function yearNote({ scores }: SubjectRisk) {
  const last = scores.findLastIndex((s) => s !== null)
  if (last < 0) return null
  const others = scores.map((finalScore, i) => ({ order: i + 1, finalScore })).filter((_, i) => i !== last)
  return passingGap(scores[last], others).year
}

export function TeacherRiskPage() {
  const navigate = useNavigate()
  const list = useUrlFilters(FILTERS)
  const [observed, setObserved] = useState<ObservationTarget | null>(null)
  const { assignment, reason } = list.values
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['early-alerts', 'mine'],
    queryFn: EarlyAlertsService.mine,
    staleTime: 60_000,
  })
  const students = data?.students ?? NONE
  const rows = sortRows(
    students.filter(
      (s) =>
        (!assignment || s.assignmentId === assignment) &&
        (!reason || s.reasons.some((r) => r.type === reason)) &&
        (!list.q || matchesWords(s.fullName, list.q)),
    ),
    list.sort.value,
    SORT_KEYS,
  )
  const subjects = [...new Map(students.map((s) => [s.assignmentId, `${s.subject} · ${classroomLabel(s.classroom)}`]))]
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
  const labelOf = (id: string) => subjects.find((s) => s.id === id)?.label ?? 'Otra'
  const { gradeDrop, absences } = data?.rules ?? {}

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Estudiantes en riesgo" description="Quiénes van mal en tus materias y por qué, sin abrir planilla por planilla." />

      <div className="flex flex-col gap-3">
        <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar por estudiante..." />
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
          <SwissSelect
            value={assignment}
            onChange={(v) => list.set({ assignment: v })}
            options={[{ id: '', label: 'Todas mis materias' }, ...subjects]}
            placeholder="Todas mis materias"
          />
          <SwissSelect
            value={reason}
            onChange={(v) => list.set({ reason: v })}
            options={[{ id: '', label: 'Todos los motivos' }, ...REASONS.map((id) => ({ id, label: REASON_LABELS[id] }))]}
            placeholder="Todos los motivos"
          />
        </div>
      </div>

      <FilterChips
        total={rows.length}
        entity={['caso', 'casos']}
        isFetching={isPending}
        onClearAll={list.clear}
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          assignment && { key: 'assignment', label: 'Materia', value: labelOf(assignment), onRemove: () => list.set({ assignment: '' }) },
          reason && {
            key: 'reason',
            label: 'Motivo',
            value: REASON_LABELS[reason as ReasonType] ?? 'Otro',
            onRemove: () => list.set({ reason: '' }),
          },
        ]}
      />

      <SwissTableContainer viewId="teacher-risk" sort={list.sort} sortColumns={SORT_COLUMNS} isPending={isPending} isFetching={isFetching}>
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-uecg-line bg-uecg-surface">
              <SortTh sort={list.sort} column="student" className={TH}>Estudiante</SortTh>
              <SortTh sort={list.sort} column="subject" className={TH}>Materia</SortTh>
              <SortTh sort={list.sort} column="score" className={TH}>Notas</SortTh>
              <th scope="col" className={TH}>Por qué</th>
              <th scope="col" className={TH}>Para aprobar el año</th>
              <th scope="col" className={`${TH} w-24 text-center`}>Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-uecg-line">
            {isPending ? (
              <SkeletonTableRows rows={8} columns={COLUMNS} />
            ) : isError || rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS} className="p-0">
                  {isError ? (
                    <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
                  ) : students.length > 0 ? (
                    <SwissEmptyState variant="no-results" onClearFilters={list.clear} />
                  ) : (
                    <SwissEmptyState
                      icon={CheckCircle2}
                      title="Nadie en riesgo por ahora"
                      description="Aquí aparecerán los estudiantes con nota menor a 51, con una caída fuerte o que faltan seguido a tu clase."
                    />
                  )}
                </td>
              </tr>
            ) : (
              rows.map((s) => {
                const year = yearNote(s)
                return (
                  <tr key={`${s.enrollmentId}-${s.assignmentId}`} className="transition-colors hover:bg-uecg-surface/60">
                    <td className="px-4 py-3 text-xs font-black text-uecg-text">{s.fullName}</td>
                    <td className="px-4 py-3">
                      <span className="block text-xs font-bold text-uecg-text">{s.subject}</span>
                      <span className="text-caption text-uecg-gray">{classroomLabel(s.classroom)}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums">
                      {lastScore(s) === null ? (
                        <span className="text-uecg-gray">Sin notas</span>
                      ) : (
                        s.scores.map((score, i) => score !== null && (
                          <span key={i} className={`mr-3 ${score < 51 ? 'font-bold text-uecg-danger' : 'text-uecg-text'}`}>
                            <span className="font-normal text-uecg-gray">T{i + 1}</span> {score}
                          </span>
                        ))
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <Badge tone={s.level === 'URGENT' ? 'danger' : 'warning'}>{s.level === 'URGENT' ? 'Urgente' : 'En observación'}</Badge>
                        <span className="text-caption text-uecg-gray">{s.reasons.map((r) => r.text).join(' · ')}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-uecg-text">{year?.text ?? <span className="text-uecg-gray">-</span>}</td>
                    <td className="px-4 py-3 text-center">
                      <RowActions
                        name={`${s.fullName}, ${s.subject}`}
                        primary={[
                          {
                            label: 'Abrir planilla',
                            icon: <PenTool className="w-4 h-4" />,
                            onSelect: () =>
                              void navigate({ to: '/grades', search: { classroom: s.classroom.id, assignment: s.assignmentId } }),
                          },
                          { label: 'Observaciones', icon: <NotebookPen className="w-4 h-4" />, onSelect: () => setObserved(s) },
                        ]}
                      />
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </SwissTableContainer>
      <p className="text-caption text-uecg-gray">
        Se avisa por la última nota menor a 51
        {!!gradeDrop && `, por bajar ${gradeDrop} puntos o más si otra caída igual lo dejaría bajo 51`}
        {!!absences && `, y por ${absences} faltas o más sin justificar a tu clase en 30 días`}. Los límites los define Dirección en
        «Alertas Tempranas». La conducta y las demás materias las ven el asesor del curso y Dirección.
      </p>
      <ObservationsDrawer target={observed} onClose={() => setObserved(null)} />
    </div>
  )
}
