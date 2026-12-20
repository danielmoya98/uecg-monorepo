import { ListChecks } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { Badge, DrawerBody, DrawerShell } from '@/shared/ui'
import type { MissedClass, PendingGrades, TeacherCompliance } from '../types/teacher-compliance.types'

/** Las fechas llegan como «2026-06-10»: se leen en UTC para no correrse un día. */
const longDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const when = (iso: string) => new Date(iso).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

interface Props {
  teacher: TeacherCompliance | null
  windowDays: number
  trimester: string
  onClose: () => void
}

/** Qué clases quedaron sin asistencia y qué notas faltan publicar. */
export function ComplianceDrawer({ teacher, windowDays, trimester, onClose }: Props) {
  return (
    <DrawerShell
      isOpen={!!teacher}
      onClose={onClose}
      title={teacher?.fullName}
      kicker="Cumplimiento docente"
      icon={<ListChecks className="w-5 h-5" />}
      maxWidth="max-w-[480px]"
    >
      {teacher && (
        <DrawerBody className="flex flex-col gap-6">
          <section aria-labelledby="missed-classes">
            <h3 id="missed-classes" className="label-swiss">Clases sin asistencia · últimos {windowDays} días</h3>
            <MissedClasses missed={teacher.attendance.missed} />
          </section>
          <section aria-labelledby="pending-grades">
            <h3 id="pending-grades" className="label-swiss">Notas sin publicar{trimester && ` · ${trimester}`}</h3>
            {teacher.grades.pending.length === 0 ? (
              <p className="text-caption text-uecg-gray">No falta ninguna.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {teacher.grades.pending.map((g) => <PendingItem key={g.assignmentId} item={g} />)}
              </ul>
            )}
          </section>
        </DrawerBody>
      )}
    </DrawerShell>
  )
}

function MissedClasses({ missed }: { missed: MissedClass[] }) {
  if (missed.length === 0) return <p className="text-caption text-uecg-gray">No falta ninguna.</p>
  return (
    <div className="flex flex-col gap-3">
      {[...new Set(missed.map((m) => m.date))].map((date) => (
        <div key={date} className="border border-uecg-line bg-uecg-surface p-3">
          <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">{longDay(date)}</p>
          <ul className="mt-1 flex flex-col gap-1">
            {missed.filter((m) => m.date === date).map((m) => (
              <li key={`${m.startTime}-${m.classroom.id}`} className="flex gap-3 text-xs text-uecg-text">
                <span className="tabular-nums text-uecg-gray">{m.startTime}–{m.endTime}</span>
                <span><b>{m.subject}</b> · {classroomLabel(m.classroom)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function PendingItem({ item }: { item: PendingGrades }) {
  return (
    <li className="border border-uecg-line bg-uecg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs text-uecg-text"><b>{item.subject}</b> · {classroomLabel(item.classroom)}</p>
        {item.overdue && <Badge tone="danger">Atrasada</Badge>}
      </div>
      <p className="mt-1 text-caption text-uecg-gray">
        Faltan {item.missing} de {item.total}
        {item.drafts > 0 && ` (${item.drafts} en borrador)`}
        {item.extendedUntil && ` · Prórroga hasta el ${when(item.extendedUntil)}`}
      </p>
    </li>
  )
}
