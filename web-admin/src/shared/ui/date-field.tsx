import { forwardRef, useCallback, useMemo, useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/shared/utils/cn'

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']

/** 'YYYY-MM-DD' ⇄ fecha local (sin pasar por UTC: evita el corrimiento de un día en Bolivia, UTC-4). */
const toIso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
function parseIso(v?: string | null): { y: number; m: number; d: number } | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(v ?? '')
  return r ? { y: +r[1], m: +r[2] - 1, d: +r[3] } : null
}
function todayIso() {
  const t = new Date()
  return toIso(t.getFullYear(), t.getMonth(), t.getDate())
}

export interface DateFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Clases del contenedor (ancho, márgenes). `className` se aplica al input. */
  wrapperClassName?: string
}

/**
 * Campo de fecha del sistema. Conserva un `<input type="date">` real (funciona igual con
 * `register()` de react-hook-form, con `value/onChange`, con su `<label htmlFor>` y en tests),
 * y reemplaza el calendario del navegador por uno en español, con el tema y navegable por teclado.
 */
export const DateField = forwardRef<HTMLInputElement, DateFieldProps>(function DateField(
  { className, wrapperClassName, disabled, readOnly, min, max, onBlur, ...props },
  ref,
) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState<string>('')

  const setRefs = useCallback(
    (el: HTMLInputElement | null) => {
      inputRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )

  /** Escribe en el input nativo y dispara el evento que React (y react-hook-form) escuchan. */
  const commit = (iso: string) => {
    const el = inputRef.current
    if (!el) return
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, iso)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    setOpen(false)
    el.focus()
  }

  const locked = disabled || readOnly

  return (
    <div className={cn('relative', wrapperClassName)}>
      <input
        ref={setRefs}
        type="date"
        lang="es-BO"
        disabled={disabled}
        readOnly={readOnly}
        min={min}
        max={max}
        className={cn('uecg-field uecg-date pr-10', className)}
        {...props}
        onBlur={(e) => {
          // Ir a su propio calendario no es salir del campo: aún no se valida.
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) onBlur?.(e)
        }}
      />
      <Popover.Root
        open={open}
        onOpenChange={(o) => {
          if (o) setCurrent(inputRef.current?.value ?? '')
          setOpen(o)
        }}
      >
        <Popover.Trigger asChild disabled={locked}>
          <button
            type="button"
            aria-label="Abrir calendario"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center text-uecg-gray hover:text-uecg-blue hover:bg-uecg-surface transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            data-uecg-modal="open"
            onOpenAutoFocus={(e) => {
              // Abrir con el foco en el día seleccionado (o en hoy), no en «mes anterior».
              e.preventDefault()
              const el = e.currentTarget as HTMLElement
              requestAnimationFrame(() => el.querySelector<HTMLButtonElement>('[role="gridcell"][tabindex="0"]')?.focus())
            }}
            className="z-[10200] w-[284px] bg-uecg-elevated border border-uecg-line shadow-uecg p-3 animate-[uecg-tooltip-in_150ms_var(--ease-uecg)]"
          >
            <Calendar
              value={current}
              min={typeof min === 'string' ? min : undefined}
              max={typeof max === 'string' ? max : undefined}
              onSelect={commit}
              onClear={() => commit('')}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
})

interface CalendarProps {
  value: string
  min?: string
  max?: string
  onSelect: (iso: string) => void
  onClear: () => void
}

function Calendar({ value, min, max, onSelect, onClear }: CalendarProps) {
  const today = todayIso()
  const initial = parseIso(value) ?? parseIso(today)!
  const [view, setView] = useState({ y: initial.y, m: initial.m })
  const [focused, setFocused] = useState(value || today)
  const gridRef = useRef<HTMLDivElement>(null)

  const outOfRange = (iso: string) => (!!min && iso < min) || (!!max && iso > max)
  // Día que recibe Tab: el enfocado si está en el mes visible; si no, el día 1.
  const fp = parseIso(focused)
  const tabStop = fp && fp.y === view.y && fp.m === view.m ? focused : toIso(view.y, view.m, 1)

  const days = useMemo(() => {
    const first = new Date(view.y, view.m, 1)
    const offset = (first.getDay() + 6) % 7 // lunes = 0
    const count = new Date(view.y, view.m + 1, 0).getDate()
    return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)] as (number | null)[]
  }, [view])

  const years = useMemo(() => {
    const now = new Date().getFullYear()
    const lo = parseIso(min)?.y ?? now - 100
    const hi = parseIso(max)?.y ?? now + 10
    return Array.from({ length: hi - lo + 1 }, (_, i) => hi - i)
  }, [min, max])

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })

  /** Flechas: día ±1 / semana ±1; PageUp/PageDown: mes. Mantiene el foco en la cuadrícula. */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const p = parseIso(focused)
    if (!p) return
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    let next: Date | null = null
    if (e.key in step) next = new Date(p.y, p.m, p.d + step[e.key])
    else if (e.key === 'PageUp') next = new Date(p.y, p.m - 1, p.d)
    else if (e.key === 'PageDown') next = new Date(p.y, p.m + 1, p.d)
    else if (e.key === 'Home') next = new Date(p.y, p.m, 1)
    else if (e.key === 'End') next = new Date(p.y, p.m + 1, 0)
    if (!next) return
    e.preventDefault()
    const iso = toIso(next.getFullYear(), next.getMonth(), next.getDate())
    setFocused(iso)
    setView({ y: next.getFullYear(), m: next.getMonth() })
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${iso}"]`)?.focus())
  }

  const navBtn =
    'h-8 w-8 inline-flex items-center justify-center text-uecg-gray hover:text-uecg-text hover:bg-uecg-surface transition-colors cursor-pointer'
  const selectCls =
    'h-8 bg-uecg-card border border-uecg-line-strong text-uecg-text text-micro font-black uppercase tracking-wider px-1.5 cursor-pointer focus:border-uecg-blue outline-none'

  return (
    <div className="flex flex-col gap-2 select-none">
      <div className="flex items-center gap-1">
        <button type="button" className={navBtn} onClick={() => shiftMonth(-1)} aria-label="Mes anterior">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <select
          aria-label="Mes"
          className={cn(selectCls, 'flex-1')}
          value={view.m}
          onChange={(e) => setView((v) => ({ ...v, m: +e.target.value }))}
        >
          {MONTHS.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Año"
          className={selectCls}
          value={view.y}
          onChange={(e) => setView((v) => ({ ...v, y: +e.target.value }))}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <button type="button" className={navBtn} onClick={() => shiftMonth(1)} aria-label="Mes siguiente">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center" aria-hidden="true">
        {WEEKDAYS.map((w, i) => (
          <span key={w} className={cn('text-micro font-black uppercase py-1', i >= 5 ? 'text-uecg-danger/80' : 'text-uecg-gray')}>
            {w}
          </span>
        ))}
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-label={`${MONTHS[view.m]} ${view.y}`}
        className="grid grid-cols-7 gap-0.5"
        onKeyDown={onKeyDown}
      >
        {days.map((d, i) => {
          if (d === null) return <span key={`e${i}`} />
          const iso = toIso(view.y, view.m, d)
          const selected = iso === value
          const isToday = iso === today
          const off = outOfRange(iso)
          const weekend = i % 7 >= 5
          return (
            <button
              key={iso}
              type="button"
              data-iso={iso}
              role="gridcell"
              aria-selected={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={`${d} de ${MONTHS[view.m]} de ${view.y}`}
              tabIndex={iso === tabStop ? 0 : -1}
              disabled={off}
              onClick={() => onSelect(iso)}
              onFocus={() => setFocused(iso)}
              className={cn(
                'h-9 text-caption font-bold tabular-nums transition-colors cursor-pointer relative',
                'disabled:opacity-30 disabled:cursor-not-allowed',
                selected
                  ? 'bg-uecg-blue text-uecg-on-blue'
                  : cn('hover:bg-uecg-surface', weekend ? 'text-uecg-gray' : 'text-uecg-text'),
                isToday && !selected && 'ring-1 ring-inset ring-uecg-blue text-uecg-blue',
              )}
            >
              {d}
            </button>
          )
        })}
      </div>

      <div className="flex items-center justify-between border-t border-uecg-line pt-2">
        <button
          type="button"
          onClick={onClear}
          className="h-8 px-2 text-micro font-black uppercase tracking-wider text-uecg-gray hover:text-uecg-danger cursor-pointer"
        >
          Borrar
        </button>
        <button
          type="button"
          disabled={outOfRange(today)}
          onClick={() => onSelect(today)}
          className="h-8 px-3 text-micro font-black uppercase tracking-wider text-uecg-blue hover:bg-uecg-surface cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Hoy
        </button>
      </div>
    </div>
  )
}
