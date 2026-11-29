import { CalendarClock, Snowflake } from 'lucide-react'
import { useCurrentSeasons } from '../hooks/use-calendar-seasons-data'
import type { SeasonRef } from '../types/academic-years.types'

const fmt = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })
}

const describe = (s: SeasonRef, upcoming: boolean) => {
  const until = s.endDate ? `hasta el ${fmt(s.endDate)}` : 'hasta nuevo aviso'
  if (upcoming) return `${s.name}: empieza el ${fmt(s.startDate)} (${until}).`
  if (s.type === 'WINTER_SCHEDULE') return `${s.name} vigente ${until}. Atrasos e ingreso se miden con estas horas.`
  return `${s.name} ${until}: no se toma asistencia.`
}

/** Franja informativa con la temporada vigente o la próxima (14 días). */
export function SeasonBanner() {
  const { data } = useCurrentSeasons()
  const active = data?.active ?? []
  const next = active.length === 0 ? data?.upcoming?.[0] : undefined
  if (active.length === 0 && !next) return null

  const items = active.length ? active.map((s) => ({ s, upcoming: false })) : [{ s: next!, upcoming: true }]
  return (
    <div role="status" className="border-b border-sky-300/40 bg-sky-50 px-4 py-2 text-sky-900 dark:bg-sky-950/40 dark:text-sky-100 sm:px-6 lg:px-8">
      {items.map(({ s, upcoming }) => (
        <p key={s.id} className="flex items-center gap-2 text-micro font-black uppercase tracking-widest">
          {s.type === 'WINTER_SCHEDULE' ? <Snowflake className="h-4 w-4 shrink-0" /> : <CalendarClock className="h-4 w-4 shrink-0" />}
          <span>{describe(s, upcoming)}</span>
        </p>
      ))}
    </div>
  )
}
