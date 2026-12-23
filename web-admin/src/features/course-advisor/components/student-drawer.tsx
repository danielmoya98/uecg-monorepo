import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { GraduationCap } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { StudentObservationsPanel } from '@/features/student-observations'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import {
  Badge, Button, DrawerActions, DrawerBody, DrawerShell, LevelBadge, Skeleton, SwissEmptyState, SwissTextarea,
} from '@/shared/ui'
import { CourseAdvisorService } from '../api/course-advisor.service'
import type { CourseStudent, CourseStudentDetail, DayStatus } from '../types/course-advisor.types'

const MIN_NOTE = 5
const PASSING = 51
const RECENT_DAYS = 10
const DAY_LABELS: Record<DayStatus, string> = {
  PRESENT: 'Presente',
  LATE: 'Atraso',
  ABSENT: 'Falta',
  PARTIAL: 'Faltó a algunas clases',
  ESCAPE: 'Llegó y luego faltó a clases',
  EXCUSED: 'Con licencia',
}
const FAULT_LABELS = { LEVE: 'Leve', GRAVE: 'Grave', MUY_GRAVE: 'Muy grave' }
const dayLabel = (day: string) =>
  new Date(`${day.slice(0, 10)}T00:00:00Z`).toLocaleDateString('es-BO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const when = (iso: string) => new Date(iso).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

/** Todo lo del estudiante en la gestión, para su asesor. Solo consulta, más una nota para Dirección. */
export function StudentDrawer({ student, onClose }: { student: CourseStudent | null; onClose: () => void }) {
  return (
    <DrawerShell
      isOpen={!!student}
      onClose={onClose}
      title={student?.fullName}
      kicker="Mi curso"
      icon={<GraduationCap className="w-5 h-5" />}
      maxWidth="max-w-[560px]"
    >
      {student && <StudentDetail key={student.enrollmentId} enrollmentId={student.enrollmentId} onClose={onClose} />}
    </DrawerShell>
  )
}

function StudentDetail({ enrollmentId, onClose }: { enrollmentId: string; onClose: () => void }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['my-classroom', 'student', enrollmentId],
    queryFn: () => CourseAdvisorService.student(enrollmentId),
    staleTime: 60_000,
  })
  return (
    <DrawerBody className="flex flex-col gap-6">
      {isError ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
      ) : data ? (
        <>
          <Sections data={data} />
          <Section title="Observaciones de docentes y asesor">
            <StudentObservationsPanel enrollmentId={enrollmentId} />
          </Section>
          <NoteForm enrollmentId={enrollmentId} onClose={onClose} />
        </>
      ) : (
        [1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)
      )}
    </DrawerBody>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="label-swiss">{title}</h3>
      {children}
    </section>
  )
}

function Sections({ data }: { data: CourseStudentDetail }) {
  const { alert, subjects, attendance, conduct, notes } = data
  const totals = [
    ['Faltas', attendance.totals.ABSENT],
    ['Atrasos', attendance.totals.LATE],
    ['Licencias', attendance.totals.EXCUSED],
  ] as const
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <LevelBadge level={data.classroom.level}>{classroomLabel(data.classroom)}</LevelBadge>
        {alert && <Badge tone={alert.level === 'URGENT' ? 'danger' : 'warning'}>{alert.level === 'URGENT' ? 'Urgente' : 'En observación'}</Badge>}
        {alert?.attended && <Badge tone="success">Atendida por Dirección</Badge>}
      </div>

      {alert && (
        <Section title="Por qué tiene una alerta">
          <ul className="flex flex-col gap-2">
            {alert.reasons.map((r) => (
              <li key={r.type} className="border border-uecg-line bg-uecg-surface p-3">
                <p className="text-xs font-bold text-uecg-text">{r.text}</p>
                <p className="mt-1 text-caption leading-relaxed text-uecg-gray tabular-nums">{r.details.join(' · ')}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Notas por trimestre">
        {!data.graded ? (
          <p className="text-caption text-uecg-gray">Inicial se evalúa sin notas numéricas.</p>
        ) : subjects.length === 0 ? (
          <p className="text-caption text-uecg-gray">Todavía no hay notas cargadas.</p>
        ) : (
          <table className="w-full border border-uecg-line text-left text-xs text-uecg-text">
            <thead>
              <tr className="border-b border-uecg-line bg-uecg-surface text-micro font-black uppercase tracking-widest text-uecg-gray">
                <th scope="col" className="px-3 py-2">Materia</th>
                {[1, 2, 3].map((t) => (
                  <th key={t} scope="col" className="w-14 px-2 py-2 text-center">
                    <abbr title={`Trimestre ${t}`} className="no-underline">T{t}</abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-uecg-line">
              {subjects.map((s) => (
                <tr key={s.subject}>
                  <th scope="row" className="px-3 py-2 font-bold">
                    {s.subject}
                    <span className="block text-caption font-normal text-uecg-gray">{s.teacher}</span>
                  </th>
                  {s.scores.map((score, i) => (
                    <td
                      key={i}
                      className={`px-2 py-2 text-center tabular-nums ${score !== null && score < PASSING ? 'font-black text-uecg-danger' : ''}`}
                    >
                      {score ?? <span aria-label="Sin nota" className="text-uecg-gray">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Asistencia de la gestión">
        <dl className="grid grid-cols-3 border border-uecg-line">
          {totals.map(([label, value]) => (
            <div key={label} className="border-r border-uecg-line p-3 last:border-r-0">
              <dt className="text-caption text-uecg-gray">{label}</dt>
              <dd className="text-xl font-black tabular-nums text-uecg-text">{value}</dd>
            </div>
          ))}
        </dl>
        {attendance.days.length > 0 && (
          <ul className="mt-2 divide-y divide-uecg-line text-xs text-uecg-text">
            {attendance.days.slice(0, RECENT_DAYS).map((d) => (
              <li key={d.day} className="flex justify-between gap-3 py-1.5">
                <span className="tabular-nums text-uecg-gray">{dayLabel(d.day)}</span>
                <span className="font-bold">{DAY_LABELS[d.status]}</span>
              </li>
            ))}
          </ul>
        )}
        {attendance.days.length > RECENT_DAYS && (
          <p className="mt-1 text-caption text-uecg-gray">Se muestran los {RECENT_DAYS} días más recientes.</p>
        )}
      </Section>

      <Section title="Conducta">
        {conduct.length === 0 ? (
          <p className="text-caption text-uecg-gray">Sin faltas registradas en esta gestión.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {conduct.map((c) => (
              <li key={c.id} className="border border-uecg-line p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-bold text-uecg-text">{c.title}</p>
                  <Badge tone={c.faultType === 'LEVE' ? 'neutral' : c.faultType === 'GRAVE' ? 'warning' : 'danger'}>{FAULT_LABELS[c.faultType]}</Badge>
                </div>
                <p className="mt-1 break-words text-xs text-uecg-text">{c.description}</p>
                <p className="mt-1 text-caption text-uecg-gray">
                  {when(c.incidentDate)}
                  {c.sanction && ` · Medida: ${c.sanction}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Seguimiento de alertas">
        {notes.length === 0 ? (
          <p className="text-caption text-uecg-gray">Todavía no hay notas.</p>
        ) : (
          <ol className="flex flex-col gap-3 border-l-2 border-uecg-line pl-4">
            {notes.map((n) => (
              <li key={n.id}>
                <p className="whitespace-pre-line break-words text-xs text-uecg-text">{n.note}</p>
                <p className="mt-0.5 text-caption text-uecg-gray">{n.author} · {when(n.createdAt)}</p>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </>
  )
}

function NoteForm({ enrollmentId, onClose }: { enrollmentId: string; onClose: () => void }) {
  const [note, setNote] = useState('')
  const queryClient = useQueryClient()
  const typed = note.trim()
  const save = useMutation({
    mutationFn: () => CourseAdvisorService.addNote(enrollmentId, typed),
    onSuccess: () => {
      setNote('')
      void queryClient.invalidateQueries({ queryKey: ['my-classroom', 'student', enrollmentId] })
      toast.success('Nota guardada')
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo guardar la nota.')),
  })
  useUnsavedChanges(typed !== '' && !save.isPending, { label: 'la nota' })

  return (
    <>
      <div>
        <label htmlFor="advisor-note" className="label-swiss">Nota para Dirección</label>
        <SwissTextarea
          id="advisor-note"
          rows={3}
          maxLength={500}
          showCount
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ej.: Conversé con el estudiante; tiene problemas para llegar a primera hora."
        />
        <p className="mt-1 text-caption leading-relaxed text-uecg-gray">
          La familia no la ve. Dirección la lee si el estudiante tiene una alerta, y no se puede borrar.
        </p>
      </div>
      <DrawerActions className="mt-auto flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cerrar</Button>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={typed.length < MIN_NOTE}>Guardar nota</Button>
      </DrawerActions>
    </>
  )
}
