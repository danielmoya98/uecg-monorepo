import { Loader2 } from 'lucide-react'
import { cn } from '@/shared/utils/cn'

const SIZES = { xs: 'w-3 h-3', sm: 'w-3.5 h-3.5', md: 'w-4 h-4', lg: 'w-6 h-6', xl: 'w-8 h-8' } as const

export interface SpinnerProps {
  size?: keyof typeof SIZES
  /** Texto para lectores de pantalla. Vacío = decorativo (dentro de un botón que ya dice «Guardando…»). */
  label?: string
  className?: string
}

/** Indicador de carga único del panel (reemplaza los `Loader2 animate-spin` sueltos). */
export function Spinner({ size = 'md', label = 'Cargando', className }: SpinnerProps) {
  return (
    <Loader2
      className={cn('animate-spin shrink-0', SIZES[size], className)}
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    />
  )
}
