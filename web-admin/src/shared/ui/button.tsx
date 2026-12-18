import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/shared/utils/cn'
import { Spinner } from './spinner'
import { Tooltip } from './tooltip'
import { SuccessCheck } from './success-check'

import { buttonClasses, type ButtonSize, type ButtonVariant } from './button-styles'

export type { ButtonSize, ButtonVariant } from './button-styles'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Muestra un spinner, desactiva el botón y anuncia el estado. */
  loading?: boolean
  /** Texto mientras carga (por defecto se conserva el texto). */
  loadingText?: ReactNode
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  fullWidth?: boolean
  /** Por qué está deshabilitado («El trimestre está cerrado»): se muestra en un tooltip. */
  disabledReason?: string
  /** Recién guardado: muestra «✓ Guardado» (ver `useSaveFeedback`). */
  saved?: boolean
  /** Texto del estado guardado (por defecto «Guardado»). */
  savedText?: ReactNode
}

/**
 * Botón del sistema de diseño UECG: geometría recta suiza, mayúsculas espaciadas
 * y colores por tokens (funciona igual en claro y oscuro).
 */
/** Clases de tamaño del botón que debe copiar su envoltorio (w-full, flex-1, md:w-auto…). */
function sizeClasses(className?: string) {
  return (className ?? '')
    .split(/\s+/)
    .filter((c) => /^(?:[a-z0-9]+:)*(?:w-|flex-1|flex-\[|basis-|self-|grow|shrink)/.test(c))
    .join(' ')
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    loading = false,
    loadingText,
    leftIcon,
    rightIcon,
    fullWidth,
    disabledReason,
    saved = false,
    savedText = 'Guardado',
    disabled,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type}
      // Guardado: no se puede volver a enviar mientras se muestra la confirmación.
      disabled={disabled || loading || saved}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, cn(fullWidth && 'w-full', saved && 'disabled:opacity-100', className))}
      {...rest}
    >
      {saved ? (
        <span role="status" className="inline-flex items-center gap-[inherit]">
          <SuccessCheck size={size === 'lg' ? 18 : 16} />
          {size !== 'icon' && savedText}
        </span>
      ) : (
        <>
      {loading ? <Spinner size={size === 'lg' ? 'md' : 'sm'} label="" /> : leftIcon}
      {size !== 'icon' && (loading && loadingText ? loadingText : children)}
      {size === 'icon' && !loading && children}
      {!loading && rightIcon}
        </>
      )}
    </button>
  )
  if (disabledReason) {
    // Envoltorio estable (no se vuelve a montar al habilitarse); el texto solo aparece deshabilitado.
    const blocked = !!disabled && !loading && !saved
    return (
      <Tooltip
        content={blocked ? disabledReason : undefined}
        wrap
        wrapFocusable={blocked}
        wrapClassName={cn(fullWidth && 'w-full', sizeClasses(className))}
      >
        {button}
      </Tooltip>
    )
  }
  return button
})
