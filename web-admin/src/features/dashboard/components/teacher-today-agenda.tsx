import { Link } from '@tanstack/react-router'
import { CalendarClock, CheckCircle2, ArrowRight, CircleDot } from 'lucide-react'
import type { TeacherTodayClass } from '../types/dashboard.types'

/**
 * Agenda del día del docente: sus clases en orden, la que está en curso
 * resaltada y el estado de asistencia de cada una.
 */
export default function TeacherTodayAgenda({ classes }: { classes: TeacherTodayClass[] }) {
  return (
    <section aria-labelledby="teacher-agenda-title" className="border border-uecg-line bg-white">
      <div className="flex items-center justify-between px-5 py-3 border-b border-uecg-line bg-gray-50/60">
        <h3
          id="teacher-agenda-title"
          className="flex items-center gap-2 text-caption font-black uppercase tracking-widest text-uecg-dark"
        >
          <CalendarClock className="w-4 h-4 text-uecg-blue" /> Agenda de hoy
        </h3>
        <Link
          to="/timetables"
          className="text-micro font-black uppercase tracking-widest text-uecg-blue hover:underline"
        >
          Ver mi horario
        </Link>
      </div>

      {classes.length === 0 ? (
        <p className="px-5 py-8 text-center text-caption font-bold uppercase tracking-widest text-uecg-gray">
          No tienes clases programadas hoy
        </p>
      ) : (
        <ul className="divide-y divide-uecg-line">
          {classes.map((c) => {
            const now = c.status === 'NOW'
            return (
              <li
                key={c.id}
                className={`flex items-center gap-4 px-5 py-3 ${now ? 'bg-blue-50/60 border-l-4 border-uecg-blue' : 'border-l-4 border-transparent'} ${
                  c.status === 'DONE' ? 'opacity-70' : ''
                }`}
              >
                <div className="w-24 shrink-0">
                  <span className="block tabular-nums text-sm font-black text-uecg-dark">{c.startTime}</span>
                  <span className="block tabular-nums text-micro text-uecg-gray">{c.endTime}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black uppercase tracking-tight text-uecg-dark truncate">{c.subject}</p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{c.group}</p>
                </div>
                {now && (
                  <span className="hidden sm:flex items-center gap-1 text-micro font-black uppercase tracking-widest text-uecg-blue">
                    <CircleDot className="w-3 h-3 animate-pulse" /> En curso
                  </span>
                )}
                {c.attendanceTaken ? (
                  <span className="flex items-center gap-1 text-micro font-black uppercase tracking-widest text-green-700 whitespace-nowrap">
                    <CheckCircle2 className="w-4 h-4" /> Asistencia lista
                  </span>
                ) : c.status === 'UPCOMING' ? (
                  <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray whitespace-nowrap">
                    Por iniciar
                  </span>
                ) : (
                  <Link
                    to="/attendance"
                    className="flex items-center gap-1 px-3 py-1.5 bg-uecg-blue text-white text-micro font-black uppercase tracking-widest whitespace-nowrap hover:bg-uecg-dark"
                  >
                    Pasar lista <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
