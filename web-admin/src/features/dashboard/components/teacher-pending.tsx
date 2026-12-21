import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { BellRing, BookOpen, CheckCircle2, ClipboardX, ListChecks } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import type { TeacherDay } from '../types/dashboard.types'

const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('es-BO', { weekday: 'short', day: 'numeric', month: 'short' })

/** Lo que el docente tiene por hacer además de las clases de hoy. */
export default function TeacherPending({ day }: { day: TeacherDay }) {
  const { missedAttendance: missed, pendingGrades: grades, atRisk, trimester } = day
  const nothing = !missed.length && !grades.length && !atRisk.total

  return (
    <section aria-labelledby="teacher-pending-title" className="border border-uecg-line bg-white">
      <h3
        id="teacher-pending-title"
        className="flex items-center gap-2 px-5 py-3 border-b border-uecg-line bg-gray-50/60 text-caption font-black uppercase tracking-widest text-uecg-dark"
      >
        <ListChecks className="w-4 h-4 text-uecg-blue" /> Pendientes
      </h3>
      {nothing && (
        <p className="flex items-center justify-center gap-2 px-5 py-8 text-caption font-bold text-green-700">
          <CheckCircle2 className="w-4 h-4" /> Estás al día
        </p>
      )}
      <div className="divide-y divide-uecg-line">
        {grades.length > 0 && (
          <Group icon={<BookOpen className="w-4 h-4" />} title={`Notas por publicar${trimester ? ` · ${trimester.name.replace('_', ' ')}` : ''}`}>
            {grades.map((g) => (
              <li key={g.assignmentId}>
                <Link
                  to="/grades"
                  search={{ classroom: g.classroom.id, assignment: g.assignmentId }}
                  className="flex items-center justify-between gap-3 px-5 py-2 hover:bg-gray-50"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-uecg-text">{g.subject}</span>
                    <span className="text-caption text-uecg-gray">{classroomLabel(g.classroom)}</span>
                  </span>
                  <span className={`shrink-0 text-right text-caption font-bold ${g.overdue ? 'text-uecg-danger' : 'text-amber-700'}`}>
                    Faltan {g.missing} de {g.total}
                    {g.drafts > 0 && <span className="block font-normal">{g.drafts} en borrador</span>}
                    {g.overdue && <span className="block">Plazo vencido</span>}
                    {g.extendedUntil && <span className="block font-normal">Prórroga hasta el {new Date(g.extendedUntil).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </Group>
        )}
        {atRisk.total > 0 && (
          <Group icon={<BellRing className="w-4 h-4" />} title="Estudiantes en riesgo">
            <li>
              <Link to="/at-risk" className="flex items-center justify-between gap-3 px-5 py-2 text-xs hover:bg-gray-50">
                <span className="text-uecg-text">
                  <strong>{atRisk.total}</strong> en tus materias
                  {atRisk.urgent > 0 && <span className="font-bold text-uecg-danger"> · {atRisk.urgent} {atRisk.urgent === 1 ? 'urgente' : 'urgentes'}</span>}
                </span>
                <span className="font-bold text-uecg-blue">Ver quiénes</span>
              </Link>
            </li>
          </Group>
        )}
        {missed.length > 0 && (
          <Group icon={<ClipboardX className="w-4 h-4" />} title={`Clases sin lista · últimos ${day.windowDays} días`}>
            {missed.map((c) => (
              <li key={`${c.date}${c.startTime}${c.classroom.id}`} className="flex items-center justify-between gap-3 px-5 py-2">
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-uecg-text">{c.subject}</span>
                  <span className="text-caption text-uecg-gray">{classroomLabel(c.classroom)}</span>
                </span>
                <span className="shrink-0 text-caption text-uecg-gray">{shortDate(c.date)}, {c.startTime}</span>
              </li>
            ))}
          </Group>
        )}
      </div>
    </section>
  )
}

function Group({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="py-3">
      <h4 className="flex items-center gap-2 px-5 pb-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
        {icon} {title}
      </h4>
      <ul>{children}</ul>
    </div>
  )
}
