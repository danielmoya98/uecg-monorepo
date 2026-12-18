import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/shared/utils/cn'
import { Spinner } from './spinner'
import { Tooltip } from './tooltip'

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
}

/**
 * Botón del sistema de diseño UECG: geometría recta suiza, mayúsculas espaciadas
 * y colores por tokens (funciona igual en claro y oscuro).
 */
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
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, cn(fullWidth && 'w-full', className))}
      {...rest}
    >
      {loading ? <Spinner size={size === 'lg' ? 'md' : 'sm'} label="" /> : leftIcon}
      {size !== 'icon' && (loading && loadingText ? loadingText : children)}
      {size === 'icon' && !loading && children}
      {!loading && rightIcon}
    </button>
  )
  if (disabled && !loading && disabledReason) {
    return (
      <Tooltip content={disabledReason} wrap>
        {button}
      </Tooltip>
    )
  }
  return button
})
