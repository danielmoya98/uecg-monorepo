import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarRange, Columns3, GraduationCap, List } from 'lucide-react'
import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { GRADE_DISPLAY_MAP } from '@/features/classrooms/types/classrooms.types'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import { matchesWords } from '@/shared/lib/search'
import { FilterChips, PageHeader, SkeletonList, SwissEmptyState, SwissSearchInput, SwissSelect, Tabs } from '@/shared/ui'
import { GradeComparisonService } from '../api/grade-comparison.service'
import { YEAR, gradeKey, latestPeriod, periodLabel } from '../lib/compare'
import { ComparisonDrawer } from './comparison-drawer'
import { CoursesTable } from './courses-table'
import { ParallelsTable } from './parallels-table'
import { SubjectsTable, type SubjectRow } from './subjects-table'

const FILTERS = { tab: 'courses', period: '', grade: '' }
const STICKY = ['tab', 'period'] as const

export function GradeComparisonPage() {
  const list = useUrlFilters(FILTERS, STICKY)
  const tab = ['subjects', 'parallels'].includes(list.values.tab) ? list.values.tab : 'courses'
  const [openId, setOpenId] = useState<string | null>(null)
  const year = useWorkingYear()
  const yearId = year.data?.id
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['grade-comparison', yearId],
    queryFn: () => GradeComparisonService.compare(yearId!),
    enabled: !!yearId,
    staleTime: 60_000,
  })

  const courses = data?.courses ?? []
  const periods = [...(data?.trimesters ?? []).map((t) => String(t.order)), YEAR]
  const period = periods.includes(list.values.period) ? list.values.period : data ? latestPeriod(data) : YEAR
  const grades = [...new Map(courses.map((c) => [gradeKey(c), c])).values()].map((c) => ({
    id: gradeKey(c),
    label: `${GRADE_DISPLAY_MAP[c.grade] ?? c.grade} de ${c.level.charAt(0)}${c.level.slice(1).toLowerCase()}`,
  }))
  // Solo los grados con más de un paralelo se pueden comparar entre sí.
  const parallels = (id: string) => courses.filter((c) => gradeKey(c) === id)
  const picked = grades.find((g) => g.id === list.values.grade)
  const comparable = grades.filter((g) => parallels(g.id).length > 1)
  const compared = comparable.find((g) => g.id === picked?.id) ?? comparable[0]

  const all: SubjectRow[] = courses.flatMap((course) =>
    course.subjects.flatMap((item) => {
      const stats = item.stats[period]
      return stats ? [{ course, item, stats }] : []
    }),
  )
  const rows = all.filter(
    (r) =>
      (!picked || gradeKey(r.course) === picked.id) &&
      (!list.q || matchesWords(`${r.item.subject} ${classroomLabel(r.course)}`, list.q)),
  )
  const selected = courses
    .flatMap((course) => course.subjects.map((item) => ({ course, item })))
    .find((s) => s.item.assignmentId === openId)

  // Cada pestaña tiene sus columnas: el orden de una no sirve en la otra.
  const changeTab = (next: string, grade = '') => list.set({ tab: next, grade, ...{ sort: '' } })

  const loading = year.isLoading || (!!yearId && isPending)

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Comparar notas"
        description={`Promedios y reprobados por curso y materia${data ? ` · Gestión ${data.year}` : ''}. Solo cuentan las notas publicadas. Los docentes no ven esta página.`}
      />

      <Tabs
        aria-label="Forma de comparar"
        value={tab}
        onValueChange={(next) => changeTab(next)}
        items={[
          { value: 'courses', label: 'Por curso', icon: <GraduationCap className="w-4 h-4" /> },
          { value: 'subjects', label: 'Por materia', icon: <List className="w-4 h-4" /> },
          { value: 'parallels', label: 'Entre paralelos', icon: <Columns3 className="w-4 h-4" /> },
        ]}
      />

      {loading ? (
        <SkeletonList rows={6} label="Cargando notas" />
      ) : isError ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
      ) : !yearId || courses.length === 0 ? (
        <SwissEmptyState
          variant="not-configured"
          title="No hay cursos para comparar"
          description="Esta gestión no tiene cursos de Primaria ni de Secundaria."
          action={{ label: 'Ir a Cursos', to: '/classrooms' }}
        />
      ) : (
        <>
          <div className={`grid grid-cols-1 gap-3 ${tab === 'subjects' ? 'lg:grid-cols-4' : 'sm:grid-cols-2'}`}>
            {tab === 'subjects' && (
              <div className="lg:col-span-2">
                <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar por materia o curso..." />
              </div>
            )}
            {tab !== 'courses' && (
              <SwissSelect
                icon={GraduationCap}
                value={tab === 'subjects' ? (picked?.id ?? '') : (compared?.id ?? '')}
                onChange={(v) => list.set({ grade: v })}
                options={tab === 'subjects' ? [{ id: '', label: 'Todos los grados' }, ...grades] : comparable}
                placeholder="Todos los grados"
              />
            )}
            <SwissSelect
              icon={CalendarRange}
              value={period}
              onChange={(v) => list.set({ period: v })}
              options={periods.map((p) => ({ id: p, label: periodLabel(p) }))}
              placeholder="Periodo"
            />
          </div>

          {all.length === 0 ? (
            <SwissEmptyState
              title="Todavía no hay notas publicadas"
              description={
                period === YEAR
                  ? 'El promedio anual aparece cuando están publicados todos los trimestres. Elige un trimestre para ver sus notas.'
                  : `Aparecerán aquí cuando los docentes publiquen las del ${periodLabel(period).toLowerCase()}.`
              }
            />
          ) : tab === 'courses' ? (
            <CoursesTable
              courses={courses}
              period={period}
              passingScore={data!.passingScore}
              sort={list.sort}
              onOpen={setOpenId}
              onSeeSubjects={(c) => changeTab('subjects', gradeKey(c))}
            />
          ) : tab === 'parallels' ? (
            compared ? (
              <ParallelsTable
                courses={parallels(compared.id)}
                period={period}
                passingScore={data!.passingScore}
                sort={list.sort}
                onOpen={setOpenId}
              />
            ) : (
              <SwissEmptyState
                title="No hay paralelos para comparar"
                description="Cada grado de esta gestión tiene un solo paralelo."
              />
            )
          ) : (
            <>
              <FilterChips
                total={rows.length}
                entity={['materia', 'materias']}
                onClearAll={list.clear}
                chips={[
                  list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
                  picked && { key: 'grade', label: 'Grado', value: picked.label, onRemove: () => list.set({ grade: '' }) },
                ]}
              />
              <SubjectsTable rows={rows} passingScore={data!.passingScore} sort={list.sort} onOpen={setOpenId} onClearFilters={list.clear} />
            </>
          )}
        </>
      )}

      <ComparisonDrawer
        selected={selected ?? null}
        period={period}
        periods={periods}
        passingScore={data?.passingScore ?? 51}
        onClose={() => setOpenId(null)}
      />
    </div>
  )
}
