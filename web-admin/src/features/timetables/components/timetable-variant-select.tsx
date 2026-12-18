import { Snowflake } from 'lucide-react'
import { useCurrentSeasons } from '@/features/academic-years/hooks/use-calendar-seasons-data'
import { useTimetableVariant, type TimetableVariant } from '../hooks/use-timetable-variant'
import { SwissFormSelect } from '@/shared/ui'

const fmt = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-BO', { day: '2-digit', month: 'short' })
}

/**
 * Selector del horario a exportar. Solo aparece si hay un horario de invierno
 * vigente o por empezar; si no, el PDF sale con el horario regular.
 */
export function TimetableVariantSelect({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { data } = useCurrentSeasons()
  const { variant, setVariant } = useTimetableVariant()
  const active = data?.active.find((s) => s.type === 'WINTER_SCHEDULE')
  const upcoming = data?.upcoming.find((s) => s.type === 'WINTER_SCHEDULE')
  if (!active && !upcoming) return null

  const options: { value: TimetableVariant; label: string }[] = active
    ? [
        { value: 'auto', label: 'Horario de invierno (vigente)' },
        { value: 'normal', label: 'Horario regular' },
      ]
    : [
        { value: 'auto', label: 'Horario regular' },
        { value: 'winter', label: `Horario de invierno (desde ${fmt(upcoming!.startDate)})` },
      ]

  return (
    <label className={`flex items-center gap-2 text-micro font-black uppercase tracking-widest ${tone === 'dark' ? 'text-white' : 'text-uecg-gray'}`}>
      <Snowflake className="h-4 w-4 shrink-0" aria-hidden />
      <span className="sr-only">Horario a exportar</span>
      <SwissFormSelect
        value={options.some((o) => o.value === variant) ? variant : 'auto'}
        onChange={(e) => setVariant(e.target.value as TimetableVariant)}
        className="uecg-field h-10 text-xs font-bold text-uecg-text"
        aria-label="Horario a exportar"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </SwissFormSelect>
    </label>
  )
}
