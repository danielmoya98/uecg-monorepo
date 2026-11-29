import type { ReactNode } from 'react'
import { cn } from '@/shared/utils/cn'

const TONES = {
  neutral: { soft: 'bg-uecg-surface text-uecg-gray border-uecg-line', solid: 'bg-uecg-gray text-white border-uecg-gray' },
  brand: { soft: 'bg-uecg-surface-tint text-uecg-blue border-uecg-blue/25', solid: 'bg-uecg-blue text-uecg-on-blue border-uecg-blue' },
  info: { soft: 'bg-uecg-info-soft text-uecg-info border-uecg-info/25', solid: 'bg-blue-600 text-white border-blue-600' },
  success: { soft: 'bg-uecg-success-soft text-uecg-success border-uecg-success/25', solid: 'bg-green-600 text-white border-green-600' },
  warning: { soft: 'bg-uecg-warning-soft text-uecg-warning border-uecg-warning/25', solid: 'bg-amber-600 text-white border-amber-600' },
  danger: { soft: 'bg-uecg-danger-soft text-uecg-danger border-uecg-danger/25', solid: 'bg-red-600 text-white border-red-600' },
} as const

export type BadgeTone = keyof typeof TONES

export interface BadgeProps {
  tone?: BadgeTone
  variant?: 'soft' | 'solid'
  size?: 'sm' | 'md'
  icon?: ReactNode
  /** Punto de estado a la izquierda (p. ej. «en línea»). */
  dot?: boolean
  className?: string
  children: ReactNode
}

/** Los rellenos sólidos usan tonos 600 (iguales en ambos temas); los tokens uecg-* de estado son para texto.
 * Etiqueta de estado (Vigente, Pendiente, Rechazada…). Colores por tokens en ambos temas. */
export function Badge({ tone = 'neutral', variant = 'soft', size = 'sm', icon, dot, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 border font-black uppercase tracking-wider whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-micro' : 'px-2.5 py-1 text-caption',
        TONES[tone][variant],
        className,
      )}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />}
      {icon}
      {children}
    </span>
  )
}
