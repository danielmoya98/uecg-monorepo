import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/shared/utils/cn'
import { Spinner } from './spinner'
import { Tooltip } from './tooltip'

const VARIANTS = {
  /** Acción de fila/tabla: discreta hasta pasar el mouse. */
  ghost: 'text-uecg-gray border-transparent hover:text-uecg-text hover:bg-uecg-surface hover:border-uecg-line',
  /** Con borde, sobre tarjeta. */
  secondary: 'text-uecg-text bg-uecg-card border-uecg-line-strong hover:text-uecg-blue hover:border-uecg-blue',
  /** Acción de marca. */
  primary: 'text-uecg-on-blue bg-uecg-blue border-uecg-blue hover:brightness-110',
  /** Eliminar, revocar. */
  danger: 'text-uecg-gray border-transparent hover:text-uecg-danger hover:bg-uecg-danger-soft hover:border-uecg-danger/30',
  /** Sobre cabeceras oscuras (bg-uecg-dark). */
  inverse: 'text-white/70 border-transparent hover:text-white hover:bg-white/10',
} as const

const SIZES = { xs: 'h-7 w-7', sm: 'h-8 w-8', md: 'h-9 w-9', lg: 'h-10 w-10' } as const

export type IconButtonVariant = keyof typeof VARIANTS

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Nombre accesible y texto del tooltip (obligatorio: un icono solo no se entiende). */
  label: string
  children: ReactNode
  variant?: IconButtonVariant
  size?: keyof typeof SIZES
  loading?: boolean
  /** Atajo que se muestra en el tooltip. */
  shortcut?: string
  /** `false` para no mostrar tooltip (p. ej. cuando ya hay texto visible al lado). */
  tooltip?: boolean
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'
  /** Por qué está deshabilitado («El trimestre está cerrado»). Se muestra en el tooltip. */
  disabledReason?: string
}

/** Botón de solo icono del sistema: tamaño táctil, foco visible y tooltip accesible. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    children,
    variant = 'ghost',
    size = 'md',
    loading = false,
    shortcut,
    tooltip = true,
    tooltipSide,
    disabledReason,
    disabled,
    className,
    type = 'button',
    ...rest
  },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center shrink-0 border transition-[background-color,border-color,color,filter,transform] duration-150 ease-uecg cursor-pointer',
        'active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size="sm" label="" /> : children}
    </button>
  )
  if (!tooltip) return button
  // Deshabilitado: el botón no recibe el mouse; el tooltip va en un envoltorio y explica por qué.
  if (disabled && !loading) {
    return (
      <Tooltip content={disabledReason ? `${label}: ${disabledReason}` : label} side={tooltipSide} wrap>
        {button}
      </Tooltip>
    )
  }
  return (
    <Tooltip content={label} shortcut={shortcut} side={tooltipSide}>
      {button}
    </Tooltip>
  )
})
