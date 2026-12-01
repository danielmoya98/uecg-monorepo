import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, FileText, Info, Search, Table2 } from 'lucide-react'
import { AcademicClosureService } from '../api/academic-closure.service'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import type { AcademicYearData } from '@/features/academic-years/types/academic-years.types'
import type { PromotionStatus, StudentAnnualSummary } from '../types/academic-closure.types'
import type { WizardStepId } from '../types/closure-wizard.types'
import { SwissTableContainer } from '@/shared/ui/swiss-table-container'
import { PageHeader } from '@/shared/ui/page-header'
import { SwissEmptyState } from '@/shared/ui/swiss-empty-state'
import { Badge, Button, type BadgeTone } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'

/** Curso (y, opcionalmente, estudiante) que se abre desde el asistente. */
export interface SheetTarget {
  academicYearId: string
  classroomId: string
  search?: string
}

const YEAR_STATUS: Record<string, string> = {
  ACTIVE: 'Activa',
  PLANNING: 'En planificación',
  CLOSED: 'Cerrada',
}

const RESULT: Record<PromotionStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Sin dictamen', tone: 'neutral' },
  PROMOVIDO: { label: 'Promovido', tone: 'success' },
  RETENIDO: { label: 'Retenido', tone: 'danger' },
  EGRESADO: { label: 'Egresado', tone: 'info' },
  RETIRADO: { label: 'Retirado', tone: 'neutral' },
  ABANDONO: { label: 'Abandono', tone: 'neutral' },
}

/** Por defecto, la gestión que se está cerrando: la activa que ya empezó o, en vacaciones, la última cerrada. */
function defaultYear(years?: AcademicYearData[]) {
  if (!years?.length) return undefined
  const active = years.find((y) => y.status === 'ACTIVE')
  const lastClosed = years.filter((y) => y.status === 'CLOSED').sort((a, b) => b.year - a.year)[0]
  return active && new Date(active.startDate) <= new Date() ? active : (lastClosed ?? active ?? years[0])
}

/**
 * Sábana anual por curso, solo de consulta: notas de los tres trimestres,
 * promedio anual y resultado de cada estudiante. Calcular promedios y emitir
 * el dictamen se hace únicamente en el asistente de cierre.
 */
export default function AnnualSheetPage({
  target,
  onGoToWizard,
}: {
  target?: SheetTarget | null
  onGoToWizard: (step: WizardStepId) => void
}) {
  // El curso que llega desde el asistente se aplica al montar (el hub cambia la `key`).
  const [pickedYear, setPickedYear] = useState(target?.academicYearId ?? '')
  const [pickedClassroom, setClassroomId] = useState(target?.classroomId ?? '')
  const [search, setSearch] = useState(target?.search ?? '')

  const years = useQuery({
    queryKey: ['annual-sheet-years'],
    queryFn: () => AcademicYearsService.getAll(1, 20, ''),
    select: (r) => (r?.data ?? []) as AcademicYearData[],
  })
  const yearId = pickedYear || defaultYear(years.data)?.id || ''

  const classrooms = useQuery({
    queryKey: ['annual-sheet-classrooms', yearId],
    queryFn: () => ClassroomsService.getAll(1, 50, undefined, yearId),
    select: (r) => r?.data ?? [],
    enabled: !!yearId,
  })
  const classroomId = classrooms.data?.some((c) => c.id === pickedClassroom)
    ? pickedClassroom
    : (classrooms.data?.[0]?.id ?? '')

  const sheet = useQuery({
    queryKey: ['annual-sheet', classroomId],
    queryFn: () => AcademicClosureService.getAnnualSheet(classroomId),
    enabled: !!classroomId,
  })
  const data = sheet.data && sheet.data.classroom.id === classroomId ? sheet.data : null

  const students = useMemo(() => {
    if (!data) return []
    const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ').trim()
    const q = norm(search)
    if (!q) return data.students
    return data.students.filter((s) => norm(s.fullName).includes(q) || s.rudeCode?.toLowerCase().includes(q))
  }, [data, search])

  const stats = useMemo(() => {
    const c = { PROMOVIDO: 0, RETENIDO: 0, EGRESADO: 0, PENDING: 0 }
    for (const s of data?.students ?? []) if (s.promotionStatus in c) c[s.promotionStatus as keyof typeof c]++
    return c
  }, [data])

  // Qué le falta a este curso: se resuelve en el asistente.
  const notice = useMemo(() => {
    if (!data || data.students.length === 0) return null
    if (data.trimesters.some((t) => t.isOpen))
      return { text: 'El año todavía está en curso: el promedio anual aparece cuando se cierren los tres trimestres.', step: null }
    const missingAvg = data.students.some((s) => s.gradesBySubject.some((g) => g.annualAverage === null))
    if (missingAvg) return { text: 'Faltan promedios anuales en este curso.', step: 'averages' as const, cta: 'Calcularlos en el asistente' }
    if (stats.PENDING > 0)
      return { text: `${stats.PENDING} estudiante(s) sin dictamen.`, step: 'dictamen' as const, cta: 'Emitirlo en el asistente' }
    return null
  }, [data, stats.PENDING])

  const showDecember = !!data?.students.some((s) => s.gradesBySubject.some((g) => g.decemberScore !== null))
  const selectedYear = years.data?.find((y) => y.id === yearId)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        kickerIcon={Table2}
        kicker="Solo consulta"
        title="Sábana por curso"
        description="Notas de los tres trimestres, promedio anual y resultado de cada estudiante. Para calcular promedios o emitir el dictamen usa el asistente de cierre."
      >
        <div className="flex flex-wrap items-end gap-3 bg-uecg-card p-2 border border-uecg-line">
          <label className="flex flex-col">
            <span className="text-micro font-bold uppercase text-uecg-secondary">Gestión</span>
            <select
              value={yearId}
              onChange={(e) => {
                setPickedYear(e.target.value)
                setClassroomId('')
              }}
              className="text-xs font-bold bg-transparent focus:outline-none cursor-pointer"
            >
              {(years.data ?? []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.year} · {YEAR_STATUS[y.status] ?? y.status}
                </option>
              ))}
            </select>
          </label>
          <span className="h-6 w-px bg-uecg-line" />
          <label className="flex flex-col">
            <span className="text-micro font-bold uppercase text-uecg-secondary">Curso</span>
            <select
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="text-xs font-bold bg-transparent focus:outline-none cursor-pointer"
            >
              {(classrooms.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {classroomLabel(c)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </PageHeader>

      {notice && (
        <div className="border border-uecg-line bg-uecg-surface p-3 flex flex-col sm:flex-row sm:items-center gap-2">
          <Info className="w-4 h-4 shrink-0 text-uecg-blue" />
          <p className="flex-1 text-caption text-uecg-text">{notice.text}</p>
          {notice.step && selectedYear?.status !== 'CLOSED' && (
            <Button variant="secondary" size="sm" onClick={() => onGoToWizard(notice.step!)}>
              {notice.cta} <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      )}

      {data && data.students.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: 'Promovidos', n: stats.PROMOVIDO, tone: 'text-uecg-success' },
            { label: 'Retenidos', n: stats.RETENIDO, tone: stats.RETENIDO ? 'text-uecg-danger' : 'text-uecg-text' },
            { label: 'Egresados', n: stats.EGRESADO, tone: 'text-uecg-blue' },
            { label: 'Sin dictamen', n: stats.PENDING, tone: 'text-uecg-gray' },
          ].map((x) => (
            <div key={x.label} className="border border-uecg-line bg-uecg-card p-3">
              <p className="text-micro font-black uppercase tracking-wider text-uecg-secondary">{x.label}</p>
              <p className={cn('text-2xl font-black', x.tone)}>{x.n}</p>
            </div>
          ))}
        </div>
      )}

      <div className="relative w-full sm:max-w-md">
        <Search className="w-4 h-4 text-uecg-secondary absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Buscar por estudiante o RUDE…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="uecg-field w-full !pl-9"
        />
      </div>

      <SwissTableContainer isFetching={sheet.isFetching}>
        {!classroomId ? (
          <SwissEmptyState icon={FileText} title="Sin cursos" description="Esta gestión no tiene cursos." />
        ) : !data ? (
          <SwissEmptyState icon={FileText} title="Cargando" description="Cargando la sábana del curso…" />
        ) : students.length === 0 ? (
          <SwissEmptyState
            icon={FileText}
            title="Sin resultados"
            description={search ? 'Ningún estudiante coincide con la búsqueda.' : 'No hay estudiantes en este curso.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface text-caption font-bold uppercase tracking-wider text-uecg-secondary">
                  <th className="py-2.5 px-3 sticky left-0 bg-uecg-surface z-10 border-r border-uecg-line min-w-[220px]">
                    Estudiante
                  </th>
                  {data.subjects.map((sub) => (
                    <th key={sub.id} className="py-2.5 px-3 text-center border-r border-uecg-line min-w-[130px]">
                      <div className="font-bold text-uecg-text truncate normal-case" title={sub.name}>
                        {sub.name}
                      </div>
                      <div className="text-micro font-mono">T1 · T2 · T3</div>
                    </th>
                  ))}
                  <th className="py-2.5 px-3 min-w-[220px]">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line">
                {students.map((st) => (
                  <SheetRow key={st.enrollmentId} st={st} subjects={data.subjects} showDecember={showDecember} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SwissTableContainer>
      <p className="text-micro text-uecg-secondary">
        En rojo, materias con promedio anual menor a 51. Una nota mal cargada se corrige con una solicitud de cambio.
      </p>
    </div>
  )
}

function SheetRow({
  st,
  subjects,
  showDecember,
}: {
  st: StudentAnnualSummary
  subjects: { id: string; name: string }[]
  showDecember: boolean
}) {
  const result = RESULT[st.promotionStatus] ?? RESULT.PENDING
  return (
    <tr className="hover:bg-uecg-surface/40 transition-colors">
      <td className="py-2.5 px-3 sticky left-0 bg-uecg-card z-10 border-r border-uecg-line">
        <div className="font-bold text-uecg-text">{st.fullName}</div>
        <div className="text-micro text-uecg-secondary font-mono">RUDE {st.rudeCode || '—'}</div>
      </td>
      {subjects.map((sub) => {
        const g = st.gradesBySubject.find((x) => x.subjectId === sub.id)
        const failed = g?.annualAverage != null && !g.isApproved
        return (
          <td key={sub.id} className={cn('py-2 px-2 text-center border-r border-uecg-line font-mono', failed && 'bg-uecg-danger-soft')}>
            <div className="text-micro text-uecg-secondary">
              {g?.t1 ?? '–'} · {g?.t2 ?? '–'} · {g?.t3 ?? '–'}
            </div>
            <div className={cn('mt-0.5 text-caption font-black', failed ? 'text-uecg-danger' : 'text-uecg-text')}>
              {g?.annualAverage ?? '–'}
            </div>
            {showDecember && g?.decemberScore != null && (
              <div className="text-micro text-uecg-secondary">Dic.: {g.decemberScore}</div>
            )}
          </td>
        )
      })}
      <td className="py-2.5 px-3">
        <Badge tone={result.tone}>{result.label}</Badge>
        {st.promotionNotes && st.promotionStatus !== 'PROMOVIDO' && (
          <div className="mt-1 text-micro text-uecg-gray">{st.promotionNotes}</div>
        )}
      </td>
    </tr>
  )
}
