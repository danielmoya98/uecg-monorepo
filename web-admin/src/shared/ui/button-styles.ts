import { cn } from '@/shared/utils/cn'

export const BUTTON_VARIANTS = {
  /** Acción principal de la pantalla. */
  primary: 'bg-uecg-blue text-uecg-on-blue border border-uecg-blue hover:brightness-110 active:brightness-95',
  /** Marino institucional (cabeceras, acciones fuertes). En oscuro se ve azul de marca. */
  dark: 'bg-uecg-dark text-white border border-uecg-dark hover:bg-uecg-blue hover:border-uecg-blue',
  /** Acción secundaria sobre tarjeta. */
  secondary: 'bg-uecg-card text-uecg-text border border-uecg-line-strong hover:border-uecg-blue hover:text-uecg-blue',
  /** Solo texto, para barras de herramientas. */
  ghost: 'bg-transparent text-uecg-gray border border-transparent hover:bg-uecg-surface hover:text-uecg-text',
  /** Confirmar / aprobar (consolidar notas, aprobar inscripción). Tono 600 en ambos temas. */
  success: 'bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-700 hover:border-emerald-700',
  /** Irreversible: eliminar, rechazar, anular. */
  // Relleno con el tono 600 (igual en ambos temas): el token uecg-danger es claro en oscuro (es para texto).
  danger: 'bg-red-600 text-white border border-red-600 hover:bg-red-700 hover:border-red-700',
  /** Peligro discreto (dentro de listas). */
  'danger-outline': 'bg-uecg-card text-uecg-danger border border-uecg-danger/40 hover:bg-uecg-danger-soft',
} as const

export const BUTTON_SIZES = {
  // Altura mínima (no fija): si una etiqueta larga no cabe, el botón crece en vez de recortarla.
  sm: 'min-h-8 px-3 py-1 gap-1.5 text-micro',
  md: 'min-h-10 px-4 py-1.5 gap-2 text-caption',
  lg: 'min-h-12 px-5 py-2 gap-2 text-caption',
  icon: 'h-9 w-9 justify-center p-0',
} as const

export type ButtonVariant = keyof typeof BUTTON_VARIANTS
export type ButtonSize = keyof typeof BUTTON_SIZES


/** Clases del botón del sistema (para componentes que no pueden usar <Button>, p. ej. motion.button). */
export function buttonClasses(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', className?: string) {
  return cn(
    'inline-flex items-center justify-center text-center leading-tight font-black uppercase tracking-wider select-none',
    'transition-[background-color,border-color,color,filter,transform] duration-150 ease-uecg',
    'active:scale-[0.98] cursor-pointer',
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className,
  )
}
