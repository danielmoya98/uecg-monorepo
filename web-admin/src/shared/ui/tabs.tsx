import { useId, type ReactNode } from 'react'
import * as RadixTabs from '@radix-ui/react-tabs'
import { m } from 'framer-motion'
import { cn } from '@/shared/utils/cn'

export interface TabItem {
  value: string
  label: ReactNode
  icon?: ReactNode
  /** Contador a la derecha (p. ej. pendientes). */
  badge?: number
  disabled?: boolean
}

export interface TabsProps {
  value: string
  onValueChange: (value: string) => void
  items: TabItem[]
  /** Contenido por pestaña; si se omite, solo se dibuja la barra (control externo). */
  panels?: Record<string, ReactNode>
  'aria-label'?: string
  className?: string
  /** Pestañas de igual ancho que ocupan toda la fila (cajones estrechos). */
  stretch?: boolean
}

/**
 * Pestañas accesibles (flechas del teclado, roles ARIA) con un indicador que se
 * desliza entre pestañas.
 */
export function Tabs({ value, onValueChange, items, panels, className, stretch, ...aria }: TabsProps) {
  const indicatorId = useId()
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange} className={className}>
      <RadixTabs.List
        aria-label={aria['aria-label']}
        className="flex border-b border-uecg-line overflow-x-auto overflow-y-hidden custom-scrollbar"
      >
        {items.map((t) => {
          const active = t.value === value
          return (
            <RadixTabs.Trigger
              key={t.value}
              value={t.value}
              data-tab={t.value}
              disabled={t.disabled}
              className={cn(
                'relative flex items-center gap-2 py-3 text-caption font-black uppercase tracking-widest whitespace-nowrap',
                stretch ? 'flex-1 min-w-0 justify-center px-2' : 'px-5',
                'transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                active ? 'text-uecg-blue' : 'text-uecg-gray hover:text-uecg-text',
              )}
            >
              {t.icon}
              {t.label}
              {t.badge ? (
                <span className="ml-0.5 min-w-[18px] px-1.5 py-0.5 bg-uecg-blue text-uecg-on-blue text-micro leading-none text-center">
                  {t.badge}
                </span>
              ) : null}
              {active && (
                <m.span
                  layoutId={`tab-indicator-${indicatorId}`}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-uecg-blue"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
            </RadixTabs.Trigger>
          )
        })}
      </RadixTabs.List>
      {panels &&
        items.map((t) => (
          <RadixTabs.Content key={t.value} value={t.value} className="outline-none">
            {panels[t.value]}
          </RadixTabs.Content>
        ))}
    </RadixTabs.Root>
  )
}
