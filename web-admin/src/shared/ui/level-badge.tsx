import { LEVEL_LABELS, levelClasses, toLevel } from '../lib/level-colors'

interface LevelBadgeProps {
  /** Nivel («PRIMARIA») o texto que empieza con él. */
  level?: string | null
  /** Texto a mostrar; por defecto, el nombre del nivel. */
  children?: React.ReactNode
  variant?: 'soft' | 'solid'
  className?: string
}

/** Chip de nivel educativo con su color (IDEAS_FUTURAS §11). El color siempre va con texto. */
export function LevelBadge({ level, children, variant = 'soft', className = '' }: LevelBadgeProps) {
  const known = toLevel(level)
  return (
    <span
      data-level={known ?? 'none'}
      className={`inline-flex items-center px-2 py-0.5 border text-micro font-black uppercase tracking-widest ${levelClasses(level, variant)} ${className}`}
    >
      {children ?? (known ? LEVEL_LABELS[known] : level)}
    </span>
  )
}
