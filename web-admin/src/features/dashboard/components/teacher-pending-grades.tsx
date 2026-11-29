import { Link } from '@tanstack/react-router'
import { BookOpen, CheckCircle2 } from 'lucide-react'

interface Item {
  assignmentId: string
  subject: string
  group: string
  missing: number
  total: number
}

/** Qué materias aún tienen estudiantes sin nota en el trimestre abierto. */
export default function TeacherPendingGrades({ items, trimester }: { items: Item[]; trimester: string }) {
  return (
    <section className="border border-uecg-line bg-white" aria-labelledby="teacher-pending-grades">
      <div className="flex items-center justify-between px-5 py-3 border-b border-uecg-line bg-gray-50/60">
        <h3 id="teacher-pending-grades" className="flex items-center gap-2 text-caption font-black uppercase tracking-widest text-uecg-dark">
          <BookOpen className="w-4 h-4 text-uecg-blue" /> Notas por completar · {trimester}
        </h3>
        <Link to="/grades" className="text-micro font-black uppercase tracking-widest text-uecg-blue hover:underline">
          Ir a la libreta
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="flex items-center justify-center gap-2 px-5 py-6 text-caption font-black uppercase tracking-widest text-green-700">
          <CheckCircle2 className="w-4 h-4" /> Todas tus notas están completas
        </p>
      ) : (
        <ul className="divide-y divide-uecg-line">
          {items.map((i) => {
            const done = i.total - i.missing
            const pct = Math.round((done / i.total) * 100)
            return (
              <li key={i.assignmentId} className="px-5 py-3 flex items-center gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black uppercase tracking-tight text-uecg-dark truncate">{i.subject}</p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{i.group}</p>
                </div>
                <div className="w-32 hidden sm:block">
                  <div className="h-1.5 bg-gray-100">
                    <div className="h-full bg-uecg-blue" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-micro text-uecg-gray">{done}/{i.total} con nota</span>
                </div>
                <span className="text-micro font-black uppercase tracking-widest text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 whitespace-nowrap">
                  Faltan {i.missing}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
