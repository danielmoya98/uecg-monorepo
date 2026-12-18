import { ActionMenu, type ActionMenuItem } from './action-menu'
import { IconButton } from './icon-button'
import { cn } from '@/shared/utils/cn'

export interface RowAction extends ActionMenuItem {
  /** Ícono obligatorio para las acciones visibles (el texto va en el tooltip). */
  icon: NonNullable<ActionMenuItem['icon']>
}

export interface RowActionsProps {
  /** Nombre de la fila para los lectores de pantalla («Matemática», «Primero A»). */
  name: string
  /** 1 o 2 acciones frecuentes, siempre visibles como íconos. */
  primary?: RowAction[]
  /** El resto, dentro del menú ⋮ (las destructivas se ordenan al final solas). */
  more?: ActionMenuItem[]
  /** Nombre accesible del ⋮ (por defecto «Más acciones: {name}»). */
  menuLabel?: string
  /** Título dentro del menú (por defecto, el nombre de la fila). */
  menuTitle?: string
  /** Bloquea todas las acciones (p. ej. mientras se genera un PDF de la fila). */
  disabled?: boolean
  className?: string
}

/**
 * Acciones de una fila según DECISIONES_UX §12: 1 o 2 visibles y el resto en ⋮.
 * Pasa solo las acciones que el rol puede usar; si no queda ninguna, no dibuja nada.
 */
export function RowActions({ name, primary = [], more = [], menuLabel, menuTitle, disabled, className }: RowActionsProps) {
  if (primary.length === 0 && more.length === 0) return null
  return (
    <div className={cn('inline-flex items-center justify-center gap-1', className)}>
      {primary.slice(0, 2).map((a) => (
        <IconButton
          key={a.label}
          label={`${a.label}: ${name}`}
          size="sm"
          variant={a.tone === 'danger' ? 'danger' : 'ghost'}
          disabled={disabled || a.disabled}
          disabledReason={a.hint}
          onClick={a.onSelect}
        >
          {a.icon}
        </IconButton>
      ))}
      {more.length > 0 && (
        <ActionMenu label={menuLabel ?? `Más acciones: ${name}`} title={menuTitle ?? name} items={more} disabled={disabled} />
      )}
    </div>
  )
}
