import { useQueryClient } from '@tanstack/react-query'
import { Eye, CalendarClock, Hammer } from 'lucide-react'
import { useAppStore } from '@/shared/store/use-app-store'
import { useAcademicYearsList, useWorkingYear } from '../hooks/use-working-year'

const fmt = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-BO', { day: 'numeric', month: 'long' })
}

/**
 * Franja que dice qué gestión se está viendo cuando no es la del día a día:
 * cerrada (solo consulta), en planificación, o la activa que aún no empezó.
 */
export function WorkingYearBanner() {
  const working = useWorkingYear()
  const years = useAcademicYearsList()
  const setSelectedYear = useAppStore((s) => s.setSelectedYear)
  const qc = useQueryClient()
  const year = working.data
  if (!year) return null

  const list = years.data ?? []
  const active = list.find((y) => y.status === 'ACTIVE')
  const lastClosed = list.filter((y) => y.status === 'CLOSED').sort((a, b) => b.year - a.year)[0]
  const switchTo = (y?: { id: string; year: number }) => {
    if (!y) return
    setSelectedYear(String(y.year), y.id)
    qc.invalidateQueries()
  }

  const view = (() => {
    if (working.isClosed)
      return {
        tone: 'border-amber-300/50 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100',
        icon: <Eye className="h-4 w-4 shrink-0" />,
        text: `Estás viendo la gestión ${year.year} (cerrada): solo consulta.`,
        action: active ? { label: `Volver a ${active.year}`, to: active } : null,
      }
    if (working.isPlanning)
      return {
        tone: 'border-violet-300/50 bg-violet-50 text-violet-900 dark:bg-violet-950/40 dark:text-violet-100',
        icon: <Hammer className="h-4 w-4 shrink-0" />,
        text: `Estás preparando la gestión ${year.year} (en planificación): todavía no está activa.`,
        action: active ? { label: `Volver a ${active.year}`, to: active } : null,
      }
    if (working.isActive && new Date(year.startDate) > new Date() && lastClosed)
      return {
        tone: 'border-sky-300/40 bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-100',
        icon: <CalendarClock className="h-4 w-4 shrink-0" />,
        text: `La gestión ${year.year} empieza el ${fmt(year.startDate)}. Las notas y cursos de ${lastClosed.year} se consultan eligiendo esa gestión.`,
        action: { label: `Ver ${lastClosed.year}`, to: lastClosed },
      }
    return null
  })()
  if (!view) return null
  const { tone, icon, text, action } = view

  return (
    <div role="status" className={`border-b px-4 py-2 sm:px-6 lg:px-8 flex flex-wrap items-center gap-x-3 gap-y-1 ${tone}`}>
      <p className="flex items-center gap-2 text-micro font-black uppercase tracking-widest">
        {icon}
        <span>{text}</span>
      </p>
      {action?.to && (
        <button
          type="button"
          onClick={() => switchTo(action.to)}
          className="text-micro font-black uppercase tracking-widest underline underline-offset-2 hover:no-underline"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
