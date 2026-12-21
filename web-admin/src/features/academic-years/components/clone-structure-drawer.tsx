import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, CheckCircle2, CopyPlus } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { Button, SkeletonList, SwissFormSelect } from '@/shared/ui'
import { DrawerActions, DrawerBody, DrawerShell } from '@/shared/ui/drawer-shell'
import { AcademicYearsService } from '../api/academic-years.service'
import type { AcademicYearData, CloneOptions, ClonePreview, CloneResult } from '../types/academic-years.types'

const LABEL = 'text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block'
const H3 = 'text-micro font-black uppercase tracking-widest text-uecg-dark border-b border-uecg-line pb-2'
const DEFAULTS = { cloneBaseRooms: true, cloneAdvisors: false, cloneAssignments: true, cloneSchedule: true }
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
type Part = keyof typeof DEFAULTS
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const PARTS: { key: Part; label: string; detail: (p: ClonePreview) => string }[] = [
  { key: 'cloneBaseRooms', label: 'Aula fija de cada curso', detail: (p) => count(p.baseRooms, 'curso la tiene', 'cursos la tienen') },
  {
    key: 'cloneAdvisors',
    label: 'Asesores de curso',
    detail: (p) => `${count(p.advisors, 'curso', 'cursos')}. Suelen cambiar cada año: revísalos después`,
  },
  {
    key: 'cloneAssignments',
    label: 'Materias y docentes',
    detail: ({ assignments: a }) =>
      [
        count(a.total - a.existing - a.inactiveSubjects, 'asignación', 'asignaciones'),
        a.existing && `${a.existing} ya están`,
        a.inactiveSubjects && `${a.inactiveSubjects} de materias dadas de baja no se copian`,
      ]
        .filter(Boolean)
        .join(' · '),
  },
  { key: 'cloneSchedule', label: 'Horario semanal', detail: (p) => count(p.slots, 'periodo de clase', 'periodos de clase') },
]

interface Props {
  /** Gestión que se prepara; `null` cierra el panel. */
  target: AcademicYearData | null
  onClose: () => void
}

export default function CloneStructureDrawer({ target, onClose }: Props) {
  return (
    <DrawerShell
      isOpen={!!target}
      onClose={onClose}
      title={`Preparar ${target?.year ?? ''}`}
      kicker="Inicio de gestión"
      icon={<CopyPlus className="w-5 h-5 text-white" />}
      headerVariant="dark"
      maxWidth="max-w-[560px]"
    >
      {target && <Assistant key={target.id} target={target} onClose={onClose} />}
    </DrawerShell>
  )
}

function Assistant({ target, onClose }: { target: AcademicYearData; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [chosen, setChosen] = useState('')
  const [parts, setParts] = useState(DEFAULTS)
  const [replacements, setReplacements] = useState<Record<string, string>>({})

  const years = useQuery({ queryKey: ['academicYears', 'all'], queryFn: () => AcademicYearsService.getAll(1, 100, '') })
  const sources = (years.data?.data ?? []).filter((y) => y.id !== target.id).sort((a, b) => b.year - a.year)
  // Por defecto, la anterior más cercana.
  const sourceId = chosen || (sources.find((y) => y.year < target.year) ?? sources[0])?.id || ''
  const preview = useQuery({
    queryKey: ['academicYears', 'clone', target.id, sourceId],
    queryFn: () => AcademicYearsService.previewClone(target.id, sourceId),
    enabled: !!sourceId,
    staleTime: 0,
  })
  const clone = useMutation({
    mutationFn: (options: CloneOptions) => AcademicYearsService.cloneStructure(target.id, options),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (error) => toast.error(apiErrorMessage(error, 'No se pudo copiar. No se cambió nada.')),
  })

  if (clone.data) return <Result result={clone.data} onClose={onClose} />

  const p = preview.data
  const missing = parts.cloneAssignments ? (p?.missingTeachers ?? []) : []
  const unassigned = missing.filter((m) => !replacements[m.id]).reduce((sum, m) => sum + m.assignments, 0)
  const newClassrooms = p ? p.classrooms.total - p.classrooms.existing : 0

  const submit = () =>
    clone.mutate({
      sourceYearId: sourceId,
      ...parts,
      cloneSchedule: parts.cloneAssignments && parts.cloneSchedule,
      replacements: missing
        .filter((m) => replacements[m.id])
        .map((m) => ({ teacherId: m.id, replacementId: replacements[m.id] })),
    })

  return (
    <DrawerBody className="flex flex-col gap-6">
        <p className="text-caption leading-relaxed text-uecg-gray bg-blue-50 border border-uecg-line p-3">
          Trae los cursos y su organización de otra gestión. Solo agrega lo que falta en la {target.year}: no cambia ni borra lo que
          ya tiene, y no copia estudiantes, notas ni asistencia.
        </p>

        {years.isLoading ? (
          <SkeletonList rows={4} label="Cargando gestiones" />
        ) : years.isError ? null : !sources.length ? (
          <p className="py-10 text-center text-caption text-uecg-gray">Todavía no hay otra gestión de la cual copiar.</p>
        ) : (
          <div>
            <label htmlFor="clone-source" className={LABEL}>Copiar desde</label>
            <SwissFormSelect
              id="clone-source"
              value={sourceId}
              onChange={(e) => {
                setChosen(e.target.value)
                setReplacements({})
              }}
              options={sources.map((y) => ({ value: y.id, label: `Gestión ${y.year}` }))}
            />
          </div>
        )}

        {preview.isLoading && <SkeletonList rows={5} label="Revisando la gestión" />}
        {(years.isError || preview.isError) && (
          <p role="alert" className="py-6 text-center text-caption text-uecg-danger">
            {apiErrorMessage(years.error ?? preview.error, 'No se pudo revisar la gestión. Vuelve a abrir el panel.')}
          </p>
        )}
        {p && p.classrooms.total === 0 && (
          <p className="py-6 text-center text-caption text-uecg-gray">La gestión {p.source.year} no tiene cursos para copiar.</p>
        )}

        {p && p.classrooms.total > 0 && (
          <>
            <section className="flex flex-col gap-3">
              <h3 className={H3}>Qué se copia</h3>
              <p className="text-xs text-uecg-text">
                <strong>{count(newClassrooms, 'curso nuevo', 'cursos nuevos')}</strong>
                {p.classrooms.existing > 0 && ` · ${p.classrooms.existing} ya están en la ${target.year}`}
              </p>
              {PARTS.map(({ key, label, detail }) => {
                const blocked = key === 'cloneSchedule' && !parts.cloneAssignments
                return (
                  <label key={key} className={`flex items-start gap-3 text-xs ${blocked ? 'opacity-50' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 accent-uecg-blue"
                      checked={parts[key] && !blocked}
                      disabled={blocked}
                      onChange={(e) => setParts({ ...parts, [key]: e.target.checked })}
                    />
                    <span>
                      <span className="block font-bold text-uecg-text">{label}</span>
                      <span className="text-caption text-uecg-gray">{blocked ? 'Necesita las materias y docentes' : detail(p)}</span>
                    </span>
                  </label>
                )
              })}
            </section>

            {missing.length > 0 && (
              <section className="flex flex-col gap-3">
                <h3 className={H3}>Docentes que ya no trabajan ({missing.length})</h3>
                <p className="text-caption text-uecg-gray">Elige quién toma sus materias, o déjalas para asignarlas después.</p>
                {missing.map((m) => (
                  <div key={m.id}>
                    <label htmlFor={`clone-${m.id}`} className="mb-1 block text-xs font-bold text-uecg-text">
                      {m.fullName} <span className="font-normal text-uecg-gray">· {count(m.assignments, 'materia', 'materias')}</span>
                    </label>
                    <SwissFormSelect
                      id={`clone-${m.id}`}
                      value={replacements[m.id] ?? ''}
                      onChange={(e) => setReplacements({ ...replacements, [m.id]: e.target.value })}
                      options={[{ value: '', label: 'Asignar después' }, ...p.teachers.map((t) => ({ value: t.id, label: t.fullName }))]}
                    />
                  </div>
                ))}
                {unassigned > 0 && (
                  <p className="flex items-start gap-2 text-caption text-uecg-gray">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    {count(unassigned, 'materia quedará', 'materias quedarán')} sin docente y sin horario.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      <DrawerActions className="mt-auto flex justify-end gap-3">
        <Button variant="secondary" size="lg" onClick={onClose} disabled={clone.isPending}>Cancelar</Button>
        <Button
          variant="primary"
          size="lg"
          onClick={submit}
          disabled={!p?.classrooms.total || preview.isFetching}
          loading={clone.isPending}
          loadingText="Copiando…"
        >
          Copiar a la {target.year}
        </Button>
      </DrawerActions>
    </DrawerBody>
  )
}

function Result({ result: r, onClose }: { result: CloneResult; onClose: () => void }) {
  const nothing = !r.classrooms && !r.assignments && !r.slots
  return (
    <DrawerBody className="flex flex-col gap-6">
        <div className="flex items-start gap-3" role="status">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-green-600" />
          <div>
            <p className="text-sm font-black text-uecg-text">
              {nothing ? `La ${r.targetYear} ya tenía todo lo que elegiste` : `La gestión ${r.targetYear} ya tiene su estructura`}
            </p>
            {!nothing && (
              <p className="mt-1 text-xs text-uecg-gray">
                Desde la {r.sourceYear}: {count(r.classrooms, 'curso', 'cursos')}, {count(r.assignments, 'materia con docente', 'materias con docente')} y{' '}
                {count(r.slots, 'periodo de horario', 'periodos de horario')}.
              </p>
            )}
          </div>
        </div>
        {(r.withoutTeacher > 0 || r.clashes.length > 0) && (
          <section className="flex flex-col gap-2">
            <h3 className={H3}>Falta completar a mano</h3>
            {r.withoutTeacher > 0 && (
              <p className="text-xs text-uecg-text">
                {count(r.withoutTeacher, 'materia sin docente', 'materias sin docente')}:{' '}
                <Link to="/teacher-assignments" className="font-bold text-uecg-blue underline">asignar en Carga Horaria</Link>
              </p>
            )}
            {r.clashes.length > 0 && (
              <>
              <p className="text-xs text-uecg-text">
                {count(r.clashes.length, 'periodo no entró', 'periodos no entraron')} en el horario porque el docente o el ambiente ya estaba ocupado:{' '}
                <Link to="/timetables" className="font-bold text-uecg-blue underline">ver horarios</Link>
              </p>
              <ul className="divide-y divide-uecg-line border border-uecg-line text-xs">
                {r.clashes.map((c) => (
                  <li key={`${c.level}${c.grade}${c.section}${c.dayOfWeek}${c.period}`} className="px-3 py-2">
                    <span className="block font-bold text-uecg-text">{c.subject} · {classroomLabel(c)}</span>
                    <span className="text-caption text-uecg-gray">{DAYS[c.dayOfWeek]}, {c.period}</span>
                  </li>
                ))}
              </ul>
              </>
            )}
          </section>
        )}
        <p className="text-caption text-uecg-gray">
          Los estudiantes pasan de curso en «Cierre &amp; Promoción». Los feriados con fecha fija ya se repiten solos; los que cambian de
          fecha (Carnaval, Viernes Santo) se anotan en Feriados.
        </p>
      <DrawerActions className="mt-auto flex justify-end gap-3">
        <Button variant="primary" size="lg" onClick={onClose}>Listo</Button>
      </DrawerActions>
    </DrawerBody>
  )
}
