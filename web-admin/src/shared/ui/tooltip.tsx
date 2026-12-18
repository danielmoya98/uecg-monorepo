import type { ReactNode } from 'react'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import { cn } from '@/shared/utils/cn'
import { SwissKbd } from './swiss-kbd'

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
  /**
   * Envuelve al hijo en un `<span>` enfocable. Hace falta cuando el hijo está deshabilitado
   * (un botón `disabled` no recibe el mouse ni el foco y el tooltip nunca aparecería).
   */
  wrap?: boolean
  /** Con `wrap`: si el envoltorio entra en el orden de Tab (solo cuando el hijo está deshabilitado). */
  wrapFocusable?: boolean
  /** Con `wrap`: clases de tamaño del hijo (`w-full`, `flex-1`) para que el envoltorio no lo encoja. */
  wrapClassName?: string
}

/**
 * Tooltip accesible (teclado y lector de pantalla), en lugar de `title=`.
 * Una frase corta; si hace falta más, va en la ayuda «?» de la pantalla.
 * El hijo debe ser un elemento interactivo (botón, enlace) o usar `wrap` / `Hint`.
 */
export function Tooltip({
  content,
  shortcut,
  side = 'top',
  children,
  className,
  wrap = false,
  wrapFocusable = true,
  wrapClassName,
}: TooltipProps) {
  const empty = content === null || content === undefined || content === ''
  // Sin texto y sin envoltorio: nada que mostrar.
  if (empty && !wrap) return <>{children}</>
  // Provider propio: funciona también fuera de <TooltipProvider> (tests, portales aislados).
  // Con envoltorio, la estructura no cambia aunque el texto desaparezca: el hijo no se vuelve a montar.
  return (
    <RadixTooltip.Provider delayDuration={350} skipDelayDuration={150}>
      <RadixTooltip.Root open={empty ? false : undefined}>
        <RadixTooltip.Trigger asChild>
          {wrap ? (
            <span
              tabIndex={wrapFocusable ? 0 : undefined}
              className={cn(
                'inline-flex [&>*]:flex-1 outline-none focus-visible:ring-2 focus-visible:ring-uecg-blue',
                wrapClassName,
              )}
            >
              {children}
            </span>
          ) : (
            children
          )}
        </RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className={cn(
              'z-[10250] flex max-w-xs items-center gap-2 px-2.5 py-1.5 border border-uecg-line bg-uecg-elevated text-uecg-text shadow-uecg',
              'text-caption font-bold tracking-wide select-none',
              'data-[state=delayed-open]:animate-[uecg-tooltip-in_120ms_ease-out]',
              className,
            )}
          >
            {content}
            {shortcut && <SwissKbd always>{shortcut}</SwissKbd>}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}

export interface HintProps {
  /** Explicación corta (qué significa la sigla, el estado o el ícono). */
  content: ReactNode
  children: ReactNode
  side?: TooltipProps['side']
  className?: string
}

/**
 * Explicación de un texto que no es botón: siglas (SER, SAB…), insignias de estado
 * (REVISIÓN SIE), íconos sueltos. Se puede enfocar con Tab para leerla con teclado.
 */
export function Hint({ content, children, side, className }: HintProps) {
  return (
    <Tooltip content={content} side={side}>
      <span
        tabIndex={0}
        className={cn('cursor-help outline-none focus-visible:ring-2 focus-visible:ring-uecg-blue', className)}
      >
        {children}
      </span>
    </Tooltip>
  )
}
