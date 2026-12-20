import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouteContext } from '@tanstack/react-router'
import { Eye, UsersRound } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { useAdvisedClassrooms } from '@/shared/hooks/use-advised-classrooms'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import { matchesWords } from '@/shared/lib/search'
import { sortRows } from '@/shared/lib/table-sort'
import {
  Badge, FilterChips, PageHeader, RowActions, SkeletonTableRows, SortTh, SwissEmptyState, SwissSearchInput, SwissSelect,
  SwissTableContainer,
} from '@/shared/ui'
import { CourseAdvisorService } from '../api/course-advisor.service'
import type { CourseStudent } from '../types/course-advisor.types'
import { StudentDrawer } from './student-drawer'

const FILTERS = { classroom: '', show: '' }
const STICKY = ['classroom'] as const
const SHOW = { alert: 'Con alerta', failing: 'Con materias bajo 51', absences: 'Con faltas', conduct: 'Con faltas de conducta' }
const SHOW_TESTS: Record<string, (s: CourseStudent) => boolean> = {
  alert: (s) => !!s.alert,
  failing: (s) => s.failing > 0,
  absences: (s) => s.absences > 0,
  conduct: (s) => s.faults > 0,
}
const SORT_KEYS = {
  student: (s: CourseStudent) => s.fullName,
  average: (s: CourseStudent) => s.average,
  failing: (s: CourseStudent) => s.failing,
  absences: (s: CourseStudent) => s.absences,
  lates: (s: CourseStudent) => s.lates,
  conduct: (s: CourseStudent) => s.faults,
}
const SORT_COLUMNS = {
  student: 'Estudiante',
  average: 'Promedio',
  failing: 'Materias bajo 51',
  absences: 'Faltas',
  lates: 'Atrasos',
  conduct: 'Conducta',
}
const NONE: CourseStudent[] = []
const TH = 'px-4 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray'
const TD = 'px-4 py-3 text-xs tabular-nums'

export function MyClassroomPage() {
  const { user } = useRouteContext({ from: '/_authenticated' })
  const list = useUrlFilters(FILTERS, STICKY)
  const { show } = list.values
  const [openId, setOpenId] = useState<string | null>(null)
  const classrooms = useAdvisedClassrooms(user?.permissions)
  const mine = classrooms.data ?? []
  const selected = mine.find((c) => c.id === list.values.classroom) ?? mine[0]
  const overview = useQuery({
    queryKey: ['my-classroom', selected?.id],
    queryFn: () => CourseAdvisorService.students(selected!.id),
    enabled: !!selected,
    staleTime: 60_000,
  })

  const { data, isPending, isFetching } = overview
  const isError = classrooms.isError || overview.isError
  const graded = data?.graded ?? true
  const students = data?.students ?? NONE
  const test = SHOW_TESTS[show]
  const rows = sortRows(
    students.filter((s) => (!test || test(s)) && (!list.q || matchesWords(s.fullName, list.q))),
    list.sort.value,
    SORT_KEYS,
  )
  const columns = graded ? 8 : 6

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Mi curso"
        description={
          selected
            ? `${classroomLabel(selected)} · ${selected.students} estudiantes. Notas de todas las materias, asistencia y conducta, solo para consulta.`
            : 'El curso que asesoras, con las notas de todas las materias, la asistencia y la conducta.'
        }
      />

      {!selected && !classrooms.isLoading && !classrooms.isError ? (
        <SwissEmptyState
          icon={UsersRound}
          title="No asesoras ningún curso"
          description="Dirección asigna al asesor en «Cursos y Paralelos». Cuando te asigne uno, aparecerá aquí."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar por estudiante..." />
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
              {mine.length > 1 && (
                <SwissSelect
                  value={selected.id}
                  onChange={(v) => list.set({ classroom: v })}
                  options={mine.map((c) => ({ id: c.id, label: classroomLabel(c) }))}
                  placeholder="Curso"
                />
              )}
              <SwissSelect
                value={show}
                onChange={(v) => list.set({ show: v })}
                options={[
                  { id: '', label: 'Todo el curso' },
                  ...Object.entries(SHOW)
                    .filter(([id]) => graded || id !== 'failing')
                    .map(([id, label]) => ({ id, label })),
                ]}
                placeholder="Todo el curso"
              />
            </div>
          </div>

          <FilterChips
            total={rows.length}
            entity={['estudiante', 'estudiantes']}
            isFetching={isPending}
            onClearAll={list.clear}
            chips={[
              list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
              show && {
                key: 'show',
                label: 'Mostrar',
                value: SHOW[show as keyof typeof SHOW] ?? 'Otro',
                onRemove: () => list.set({ show: '' }),
              },
            ]}
          />

          <SwissTableContainer viewId="my-classroom" sort={list.sort} sortColumns={SORT_COLUMNS} isPending={isPending} isFetching={isFetching}>
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface">
                  <SortTh sort={list.sort} column="student" className={TH}>Estudiante</SortTh>
                  {graded && (
                    <>
                      <SortTh sort={list.sort} column="average" className={TH}>
                        {data?.trimester ? `Promedio T${data.trimester}` : 'Promedio'}
                      </SortTh>
                      <SortTh sort={list.sort} column="failing" className={TH}>Bajo 51</SortTh>
                    </>
                  )}
                  <SortTh sort={list.sort} column="absences" className={TH}>Faltas</SortTh>
                  <SortTh sort={list.sort} column="lates" className={TH}>Atrasos</SortTh>
                  <SortTh sort={list.sort} column="conduct" className={TH}>Conducta</SortTh>
                  <th scope="col" className={TH}>Alerta</th>
                  <th scope="col" className={`${TH} w-24 text-center`}>Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line">
                {isError || (!isPending && rows.length === 0) ? (
                  <tr>
                    <td colSpan={columns} className="p-0">
                      {isError ? (
                        <SwissEmptyState
                          variant="error"
                          action={{ label: 'Reintentar', onClick: () => void (classrooms.isError ? classrooms.refetch() : overview.refetch()) }}
                        />
                      ) : students.length > 0 ? (
                        <SwissEmptyState variant="no-results" onClearFilters={list.clear} />
                      ) : (
                        <SwissEmptyState icon={UsersRound} title="El curso no tiene estudiantes" description="Aparecerán cuando se inscriban en esta gestión." />
                      )}
                    </td>
                  </tr>
                ) : isPending ? (
                  <SkeletonTableRows rows={8} columns={columns} />
                ) : (
                  rows.map((s) => (
                    <tr key={s.enrollmentId} className="transition-colors hover:bg-uecg-surface/60">
                      <td className="px-4 py-3 text-xs font-black text-uecg-text">{s.fullName}</td>
                      {graded && (
                        <>
                          <td className={`${TD} font-bold ${s.average !== null && s.average < 51 ? 'text-uecg-danger' : 'text-uecg-text'}`}>{s.average ?? 'Sin notas'}</td>
                          <td className={TD}>{s.failing}</td>
                        </>
                      )}
                      <td className={TD}>{s.absences}</td>
                      <td className={TD}>{s.lates}</td>
                      <td className={TD}>{s.faults}</td>
                      <td className="px-4 py-3">
                        {s.alert ? (
                          <div className="flex flex-col items-start gap-1">
                            <Badge tone={s.alert.level === 'URGENT' ? 'danger' : 'warning'}>{s.alert.level === 'URGENT' ? 'Urgente' : 'En observación'}</Badge>
                            <span className="text-caption text-uecg-gray">{s.alert.reasons.join(' · ')}</span>
                          </div>
                        ) : (
                          <span className="text-caption text-uecg-gray">Ninguna</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <RowActions
                          name={s.fullName}
                          primary={[{ label: 'Ver estudiante', icon: <Eye className="w-4 h-4" />, onSelect: () => setOpenId(s.enrollmentId) }]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </SwissTableContainer>
          <p className="text-caption text-uecg-gray">
            Las faltas son días completos sin justificar de toda la gestión. No se cuentan los días en que nadie tomó asistencia en el curso.
          </p>
        </>
      )}

      <StudentDrawer student={students.find((s) => s.enrollmentId === openId) ?? null} onClose={() => setOpenId(null)} />
    </div>
  )
}
