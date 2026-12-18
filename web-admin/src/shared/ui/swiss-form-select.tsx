import {
  Children,
  forwardRef,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown, Search } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { matchesWords } from '@/shared/lib/search'

export interface SwissFormSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Clases del contenedor (ancho, márgenes). `className` se aplica al botón visible. */
  wrapperClassName?: string
  /** Buscador dentro de la lista. Por defecto, solo con más de 10 opciones. */
  searchable?: boolean
  /** Alternativa a escribir los `<option>` como hijos. */
  options?: ReadonlyArray<{ value: string; label: string }>
  /** Texto cuando no hay nada elegido (no aparece en la lista). */
  placeholder?: string
}

interface ParsedOption {
  value: string
  label: string
  disabled: boolean
}

const SEARCH_THRESHOLD = 10

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

/** Lee los `<option>` hijos (también dentro de fragmentos y listas). */
function parseOptions(children: ReactNode): ParsedOption[] {
  const out: ParsedOption[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean; hidden?: boolean }>(child)) return
    if (child.type === 'option') {
      if (child.props.hidden) return
      const label = textOf(child.props.children)
      out.push({
        value: child.props.value !== undefined ? String(child.props.value) : label,
        label,
        disabled: Boolean(child.props.disabled),
      })
    } else {
      out.push(...parseOptions(child.props.children))
    }
  })
  return out
}

const valueSetter = () => Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')

/**
 * Desplegable de formulario del sistema (DECISIONES_UX §11.5). Conserva un `<select>` real
 * (oculto) con sus `<option>`: funciona igual con `register()` de react-hook-form, con
 * `value/onChange`, con su `<label htmlFor>` y en las pruebas (`fireEvent.change`). Encima
 * dibuja una lista con el tema, navegable con flechas, Inicio/Fin, Enter y Esc, y con
 * buscador cuando hay muchas opciones.
 */
export const SwissFormSelect = forwardRef<HTMLSelectElement, SwissFormSelectProps>(function SwissFormSelect(
  { className, wrapperClassName, children, options: optionList, placeholder, disabled, searchable, onFocus, ...props },
  ref,
) {
  const uid = useId()
  const selectRef = useRef<HTMLSelectElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)

  const options = useMemo<ParsedOption[]>(
    () => [...(optionList ?? []).map((o) => ({ ...o, disabled: false })), ...parseOptions(children)],
    [children, optionList],
  )
  const withSearch = searchable ?? options.length > SEARCH_THRESHOLD

  const setRefs = useCallback(
    (el: HTMLSelectElement | null) => {
      selectRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )

  // Valor actual: el prop si es controlado; si no, el del <select> (react-hook-form lo
  // escribe con `el.value = …` sin disparar eventos, así que se intercepta ese setter).
  const subscribe = useCallback((notify: () => void) => {
    const el = selectRef.current
    if (!el) return () => {}
    const proto = valueSetter()
    Object.defineProperty(el, 'value', {
      configurable: true,
      get: () => proto?.get?.call(el),
      set: (v: string) => {
        proto?.set?.call(el, v)
        notify()
      },
    })
    el.addEventListener('change', notify)
    return () => {
      el.removeEventListener('change', notify)
      delete (el as unknown as Record<string, unknown>).value
    }
  }, [])
  const domValue = useSyncExternalStore(
    subscribe,
    () => selectRef.current?.value ?? null,
    () => null,
  )
  const current =
    props.value !== undefined
      ? String(props.value)
      : (domValue ?? String(props.defaultValue ?? (placeholder !== undefined ? '' : options[0]?.value) ?? ''))
  const selected = options.find((o) => o.value === current)
  const isPlaceholder = !selected || selected.value === ''

  const visible = useMemo(
    () => (withSearch && query ? options.filter((o) => o.value !== '' && matchesWords(o.label, query)) : options),
    [options, query, withSearch],
  )

  // Nombre accesible: el `<label htmlFor>` del select pasa a nombrar al botón visible.
  useEffect(() => {
    const trigger = triggerRef.current
    const label = selectRef.current?.labels?.[0]
    if (!trigger || props['aria-label'] || !label) return
    if (!label.id) label.id = `${uid}-label`
    trigger.setAttribute('aria-labelledby', label.id)
  })

  const close = () => {
    setOpen(false)
    setQuery('')
    selectRef.current?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    triggerRef.current?.focus()
  }

  /** Escribe en el `<select>` y dispara el `change` que escuchan React y react-hook-form. */
  const commit = (value: string) => {
    const el = selectRef.current
    if (!el) return
    if (el.value !== value) {
      valueSetter()?.set?.call(el, value)
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }
    close()
  }

  const openList = () => {
    if (disabled) return
    setActive(Math.max(0, options.findIndex((o) => o.value === current)))
    setOpen(true)
  }

  const move = (from: number, step: number) => {
    if (!visible.length) return -1
    let i = from
    for (let n = 0; n < visible.length; n++) {
      i = (i + step + visible.length) % visible.length
      if (!visible[i].disabled) return i
    }
    return from
  }

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((a) => move(a, 1))
    else if (e.key === 'ArrowUp') setActive((a) => move(a < 0 ? 0 : a, -1))
    else if (e.key === 'Home') setActive(move(-1, 1))
    else if (e.key === 'End') setActive(move(visible.length, -1))
    else if (e.key === 'Enter') {
      const opt = visible[active]
      if (opt && !opt.disabled) commit(opt.value)
    } else if (e.key === 'Tab') {
      setOpen(false)
      setQuery('')
      return
    } else return
    e.preventDefault()
  }

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, open])

  const onTriggerKey = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openList()
    }
  }

  return (
    <div className={cn('relative', wrapperClassName)}>
      <select
        ref={setRefs}
        {...props}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onFocus={(e) => {
          onFocus?.(e)
          triggerRef.current?.focus()
        }}
      >
        {placeholder !== undefined && (
          <option value="" hidden>
            {placeholder}
          </option>
        )}
        {optionList?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <Popover.Root open={open} onOpenChange={(o) => (o ? openList() : close())}>
        <Popover.Trigger asChild disabled={disabled}>
          <button
            ref={triggerRef}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={open ? `${uid}-list` : undefined}
            aria-label={props['aria-label']}
            aria-invalid={props['aria-invalid']}
            onKeyDown={onTriggerKey}
            className={cn(
              'uecg-field flex items-center justify-between gap-2 text-left cursor-pointer disabled:cursor-not-allowed',
              className,
            )}
          >
            <span className={cn('truncate', isPlaceholder && 'text-uecg-gray')}>{selected?.label ?? placeholder ?? ''}</span>
            <ChevronDown
              className={cn('w-4 h-4 shrink-0 text-uecg-gray transition-transform duration-150', open && 'rotate-180 text-uecg-blue')}
              aria-hidden
            />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              ;(withSearch ? listRef.current?.parentElement?.querySelector('input') : listRef.current)?.focus()
            }}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onKeyDown={onListKey}
            className="z-[10000] min-w-[var(--radix-popover-trigger-width)] max-w-[min(28rem,calc(100vw-1rem))] border border-uecg-line-strong bg-uecg-card shadow-xl animate-in fade-in slide-in-from-top-1 duration-150"
          >
            {withSearch && (
              <label className="flex items-center gap-2 border-b border-uecg-line px-3 py-2">
                <Search className="w-3.5 h-3.5 text-uecg-gray shrink-0" aria-hidden />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setActive(0)
                  }}
                  placeholder="Buscar…"
                  aria-label="Buscar opción"
                  aria-controls={`${uid}-list`}
                  aria-activedescendant={active >= 0 ? `${uid}-opt-${active}` : undefined}
                  className="w-full bg-transparent text-caption text-uecg-text outline-none placeholder:text-uecg-gray"
                />
              </label>
            )}
            <div
              ref={listRef}
              id={`${uid}-list`}
              role="listbox"
              tabIndex={-1}
              aria-activedescendant={active >= 0 ? `${uid}-opt-${active}` : undefined}
              className="max-h-64 overflow-y-auto custom-scrollbar py-1 outline-none"
            >
              {visible.length === 0 && <p className="px-3 py-2 text-caption text-uecg-gray">Sin coincidencias</p>}
              {visible.map((o, i) => {
                const isSel = o.value === current
                return (
                  <div
                    key={`${o.value}-${i}`}
                    id={`${uid}-opt-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={isSel}
                    aria-disabled={o.disabled || undefined}
                    onPointerMove={() => !o.disabled && setActive(i)}
                    onClick={() => !o.disabled && commit(o.value)}
                    className={cn(
                      'flex items-center justify-between gap-3 px-3 py-2 text-caption cursor-pointer select-none',
                      o.value === '' ? 'text-uecg-gray' : 'text-uecg-text',
                      i === active && 'bg-uecg-surface',
                      isSel && 'font-bold text-uecg-blue',
                      o.disabled && 'opacity-40 cursor-not-allowed',
                    )}
                  >
                    <span className="truncate">{o.label}</span>
                    {isSel && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden />}
                  </div>
                )
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
})

export default SwissFormSelect
