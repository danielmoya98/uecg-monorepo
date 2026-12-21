import { Link } from '@tanstack/react-router'
import { ArrowRight, CalendarClock, CheckCircle2, CircleDot } from 'lucide-react'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import type { TeacherDay, TeacherTodayClass } from '../types/dashboard.types'

const NOTE = 'text-micro font-bold uppercase tracking-widest whitespace-nowrap'

/** Clases de hoy en orden: la que está en curso resaltada y el estado de su asistencia. */
export default function TeacherTodayAgenda({ day }: { day: TeacherDay }) {
  return (
    <section aria-labelledby="teacher-agenda-title" className="border border-uecg-line bg-white">
      <div className="flex items-center justify-between px-5 py-3 border-b border-uecg-line bg-gray-50/60">
        <h3 id="teacher-agenda-title" className="flex items-center gap-2 text-caption font-black uppercase tracking-widest text-uecg-dark">
          <CalendarClock className="w-4 h-4 text-uecg-blue" /> Clases de hoy
        </h3>
        <Link to="/timetables" className="text-micro font-black uppercase tracking-widest text-uecg-blue hover:underline">
          Ver mi horario
        </Link>
      </div>

      {day.classes.length === 0 ? (
        <p className="px-5 py-8 text-center text-caption text-uecg-gray">
          {day.noClassesToday ? `Hoy no hay clases: ${day.noClassesToday}.` : 'Hoy no tienes clases.'}
        </p>
      ) : (
        <ul className="divide-y divide-uecg-line">
          {day.classes.map((c) => (
            <li
              key={c.id}
              className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 border-l-4 ${
                c.status === 'NOW' ? 'bg-blue-50/60 border-uecg-blue' : 'border-transparent'
              }`}
            >
              <div className="w-14 shrink-0 tabular-nums">
                <span className="block text-sm font-black text-uecg-dark">{c.startTime}</span>
                <span className="block text-micro text-uecg-gray">{c.endTime}</span>
              </div>
              <div className="min-w-0 flex-1 basis-40">
                <p className="text-xs font-black text-uecg-dark">{c.subjectName}</p>
                <p className="text-caption text-uecg-gray">{[classroomLabel(c.classroom), c.room].filter(Boolean).join(' · ')}</p>
                {c.isSubstitution && <p className="text-caption font-bold text-amber-700">Suplencia: cubres a {c.teacherName}</p>}
                {c.coveredBy && <p className="text-caption font-bold text-amber-700">Hoy la dicta {c.coveredBy}</p>}
              </div>
              {c.status === 'NOW' && (
                <span className={`${NOTE} flex items-center gap-1 text-uecg-blue`}>
                  <CircleDot className="w-3 h-3" /> En curso
                </span>
              )}
              <Attendance item={c} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Attendance({ item }: { item: TeacherTodayClass }) {
  if (item.attendance === 'COVERED') return null
  if (item.attendance === 'UPCOMING') return <span className={`${NOTE} text-uecg-gray`}>Por iniciar</span>
  if (item.attendance === 'TAKEN')
    return (
      <span className={`${NOTE} flex items-center gap-1 text-green-700`}>
        <CheckCircle2 className="w-4 h-4" /> Lista tomada
      </span>
    )
  return (
    <Link
      to="/attendance"
      search={{ class: item.id }}
      className="flex items-center gap-1 px-3 py-1.5 bg-uecg-blue text-white text-micro font-black uppercase tracking-widest whitespace-nowrap hover:bg-uecg-dark"
    >
      Pasar lista <ArrowRight className="w-3 h-3" />
    </Link>
  )
}
