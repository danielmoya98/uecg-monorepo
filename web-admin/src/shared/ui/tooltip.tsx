import type { ReactNode } from 'react'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import { cn } from '@/shared/utils/cn'

/** Se monta una vez en la raíz: retardo común y paso rápido entre tooltips vecinos. */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <RadixTooltip.Provider delayDuration={350} skipDelayDuration={150}>
      {children}
    </RadixTooltip.Provider>
  )
}

export interface TooltipProps {
  content: ReactNode
  /** Atajo de teclado que se muestra junto al texto (p. ej. «N»). */
  shortcut?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  children: ReactNode
  className?: string
}

/**
 * Tooltip accesible (teclado y lector de pantalla), en lugar de `title=`.
 * El hijo debe ser un elemento interactivo (botón, enlace).
 */
export function Tooltip({ content, shortcut, side = 'top', children, className }: TooltipProps) {
  // Provider propio: funciona también fuera de <TooltipProvider> (tests, portales aislados).
  return (
    <RadixTooltip.Provider delayDuration={350} skipDelayDuration={150}>
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            'z-[10250] flex items-center gap-2 px-2.5 py-1.5 border border-uecg-line bg-uecg-elevated text-uecg-text shadow-uecg',
            'text-caption font-bold tracking-wide select-none',
            'data-[state=delayed-open]:animate-[uecg-tooltip-in_120ms_ease-out]',
            className,
          )}
        >
          {content}
          {shortcut && (
            <kbd className="px-1.5 py-0.5 border border-uecg-line bg-uecg-surface text-micro font-mono text-uecg-gray">
              {shortcut}
            </kbd>
          )}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}
