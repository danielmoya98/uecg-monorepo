import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { addDays, monthEnd, monthName, monthsBetween } from '@/shared/lib/periods'
import { IconButton } from './icon-button'

interface WeekNavProps {
  /** Lunes de la semana elegida. */
  value: string
  onChange: (monday: string) => void
  /** Solo se llega a semanas con algún día (lunes a viernes) entre estos topes. */
  min?: string
  max?: string
}

/** «◀ Semana del 14 al 18 de diciembre de 2026 ▶»: cambia de semana sin abrir un calendario. */
export function WeekNav({ value, onChange, min, max }: WeekNavProps) {
  const friday = addDays(value, 4)
  const sameMonth = value.slice(0, 7) === friday.slice(0, 7)
  const month = (iso: string) => monthName(iso.slice(0, 7)).toLowerCase()
  return (
    <div className="flex items-center border border-uecg-line-strong bg-uecg-card">
      <IconButton
        label="Semana anterior"
        onClick={() => onChange(addDays(value, -7))}
        disabled={!!min && addDays(value, -3) < min}
      >
        <ChevronLeft className="w-4 h-4" />
      </IconButton>
      <p aria-live="polite" className="flex-1 px-1 py-2.5 text-center text-caption font-bold text-uecg-text tabular-nums">
        Semana del {+value.slice(8, 10)}
        {!sameMonth && ` de ${month(value)}`} al {+friday.slice(8, 10)} de {month(friday)} de {friday.slice(0, 4)}
      </p>
      <IconButton
        label="Semana siguiente"
        onClick={() => onChange(addDays(value, 7))}
        disabled={!!max && addDays(value, 7) > max}
      >
        <ChevronRight className="w-4 h-4" />
      </IconButton>
    </div>
  )
}

interface MonthGridProps {
  /** 'YYYY-MM' */
  value: string
  onChange: (month: string) => void
  /** Primer y último día de la gestión: definen qué meses se muestran. */
  from: string
  to: string
  /** Los meses que empiezan después quedan deshabilitados. */
  max?: string
}

/** Meses de la gestión en una cuadrícula; se elige el mes completo. */
export function MonthGrid({ value, onChange, from, to, max }: MonthGridProps) {
  const months = monthsBetween(from, to)
  const severalYears = from.slice(0, 4) !== to.slice(0, 4)
  return (
    <div role="group" aria-label="Mes" className="grid grid-cols-4 gap-1.5">
      {months.map((m) => {
        const on = m === value
        const year = m.slice(0, 4)
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            aria-label={`${monthName(m)} de ${year}`}
            disabled={(!!max && `${m}-01` > max) || monthEnd(m) < from}
            onClick={() => onChange(m)}
            className={cn(
              'py-2.5 border text-caption font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed',
              on
                ? 'bg-uecg-blue text-uecg-on-blue border-uecg-blue'
                : 'bg-uecg-card text-uecg-text border-uecg-line enabled:hover:border-uecg-blue',
            )}
          >
            {monthName(m, 'short')}
            {severalYears && ` ${year}`}
          </button>
        )
      })}
    </div>
  )
}
