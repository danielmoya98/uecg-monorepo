import type { ComponentType } from 'react'
import { m, AnimatePresence } from 'framer-motion'
import { CheckSquare, ChevronUp, X } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { ActionMenu } from './action-menu'
import { AnimatedNumber } from './animated-number'
import { Spinner } from './spinner'
import { SwissKbd } from './swiss-kbd'
import { Tooltip } from './tooltip'
import { useHotkey } from '../hooks/use-hotkey'

export interface SwissBatchAction {
  label: string
  icon?: ComponentType<{ className?: string }>
  variant?: 'danger' | 'primary' | 'secondary'
  onClick: () => void
}

export interface SwissBatchActionBarProps {
  selectedCount: number
  /** Singular y plural: ['estudiante', 'estudiantes']. */
  entity: [one: string, many: string]
  /** Elegidos que no están a la vista (otra página o fuera del filtro). */
  hiddenCount?: number
  onClear: () => void
  actions: (SwissBatchAction | false | undefined)[]
  /** Hay un lote en marcha: la barra se bloquea hasta que termine. */
  busy?: boolean
}

/** Botones directos en escritorio; el resto va en «Más». En celular, todo en un menú. */
const DIRECT = 3

const VARIANTS = {
  danger: 'bg-red-600 hover:bg-red-700 text-white border-transparent',
  // Blanco literal: en tema oscuro `bg-white` se redirige al color de tarjeta.
  primary: 'bg-[#ffffff] hover:bg-[#e5e7eb] text-[#171717] border-[#ffffff]',
  secondary: 'bg-white/10 hover:bg-white/20 text-white border-white/10',
} as const

const BUTTON =
  'inline-flex items-center gap-1.5 min-h-9 px-3 border text-micro font-black uppercase tracking-widest whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** Barra flotante con las acciones en lote de la tabla. Sin acciones para el rol, no aparece. */
export function SwissBatchActionBar({ selectedCount, entity, hiddenCount = 0, onClear, actions, busy = false }: SwissBatchActionBarProps) {
  const available = actions.filter((a): a is SwissBatchAction => !!a)
  const isVisible = selectedCount > 0 && available.length > 0
  // ESC limpia la selección (si no hay un drawer abierto ni se está escribiendo).
  useHotkey('Escape', onClear, { enabled: isVisible && !busy })

  const overflow = available.length > DIRECT
  const direct = overflow ? available.slice(0, DIRECT - 1) : available
  const rest = overflow ? available.slice(DIRECT - 1) : []

  const menu = (items: SwissBatchAction[], label: string, className: string) => (
    <ActionMenu
      label={label}
      disabled={busy}
      items={items.map(({ label: text, icon: Icon, variant, onClick }) => ({
        label: text,
        icon: Icon && <Icon />,
        tone: variant === 'danger' ? 'danger' : 'default',
        separatorBefore: variant === 'danger',
        onSelect: onClick,
      }))}
      trigger={
        <button type="button" disabled={busy} className={cn(BUTTON, VARIANTS.secondary, className)}>
          {label} <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      }
    />
  )

  return (
    <>
      {/* Deja sitio para que la barra no tape la paginación ni las últimas filas. */}
      {isVisible && <div aria-hidden="true" className="h-16 shrink-0 order-last" />}
      <AnimatePresence>
        {isVisible && (
          <div className="fixed inset-x-0 bottom-4 sm:bottom-6 z-50 flex justify-center px-3 pointer-events-none">
            <m.div
              role="region"
              aria-label="Acciones en lote"
              aria-busy={busy || undefined}
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className="pointer-events-auto flex items-center gap-2 sm:gap-3 max-w-full bg-uecg-dark dark:bg-black text-white px-3 sm:px-5 py-2.5 border border-white/20 dark:border-uecg-line-strong shadow-2xl select-none"
            >
              <div className="flex items-center gap-2 min-w-0 border-r border-white/20 pr-3 sm:pr-4" role="status">
                {busy ? <Spinner size="sm" label="" /> : <CheckSquare className="w-4 h-4 text-blue-300 shrink-0" aria-hidden="true" />}
                <span className="min-w-0 leading-tight">
                  <span className="block text-xs font-black whitespace-nowrap">
                    <AnimatedNumber value={selectedCount} duration={0.25} />{' '}
                    <span className="text-micro font-bold text-white/70">{selectedCount === 1 ? entity[0] : entity[1]}</span>
                  </span>
                  {hiddenCount > 0 && (
                    <span className="block text-micro font-bold text-white/60 truncate">{hiddenCount} fuera de esta vista</span>
                  )}
                </span>
              </div>

              <div className="hidden md:flex items-center gap-2">
                {direct.map(({ label, icon: Icon, variant = 'secondary', onClick }) => (
                  <button key={label} type="button" onClick={onClick} disabled={busy} className={cn(BUTTON, VARIANTS[variant])}>
                    {Icon && <Icon className="w-3.5 h-3.5" />}
                    {label}
                  </button>
                ))}
                {rest.length > 0 && menu(rest, 'Más', '')}
              </div>
              <div className="md:hidden">{menu(available, 'Acciones', '')}</div>

              <Tooltip content="Quitar la selección (Esc)">
                <button
                  type="button"
                  onClick={onClear}
                  disabled={busy}
                  aria-label="Quitar la selección"
                  className="flex items-center gap-1 min-h-9 px-2 hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <SwissKbd tone="inverse" className="hidden md:inline-flex text-micro opacity-80">ESC</SwissKbd>
                </button>
              </Tooltip>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
export default SwissBatchActionBar
