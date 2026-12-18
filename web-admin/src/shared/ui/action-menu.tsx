import type { ReactNode } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { MoreVertical } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { orderMenuItems } from './action-menu-order'

export interface ActionMenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  /** Acción destructiva (texto rojo). */
  tone?: 'default' | 'danger'
  disabled?: boolean
  /** Línea divisoria antes de este elemento. */
  separatorBefore?: boolean
  /** Texto secundario (p. ej. motivo de que esté desactivado). */
  hint?: string
  /** Atributos extra del elemento (p. ej. id / data-tour para el recorrido guiado). */
  attrs?: Record<string, string>
}

export interface ActionMenuProps {
  /** Nombre accesible del botón (p. ej. «Acciones de Juan Pérez»). */
  label: string
  items: ActionMenuItem[]
  /** Botón propio; por defecto, «⋮». */
  trigger?: ReactNode
  align?: 'start' | 'center' | 'end'
  /** Título opcional dentro del menú. */
  title?: string
  triggerClassName?: string
  disabled?: boolean
}

/**
 * Menú de acciones (⋮) accesible: flechas y Enter, Escape, foco devuelto al botón,
 * se reposiciona solo cerca de los bordes y funciona dentro de cajones y tablas con scroll.
 */
export function ActionMenu({ label, items, trigger, align = 'end', title, triggerClassName, disabled }: ActionMenuProps) {
  // Regla (DECISIONES_UX §12): las destructivas siempre al final, en rojo y separadas.
  const visible = orderMenuItems(items.filter(Boolean))
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild disabled={disabled}>
        {trigger ?? (
          <button
            type="button"
            aria-label={label}
            className={cn(
              'inline-flex h-8 w-8 items-center justify-center border border-transparent text-uecg-gray transition-colors cursor-pointer',
              'hover:text-uecg-text hover:bg-uecg-surface hover:border-uecg-line',
              'data-[state=open]:text-uecg-blue data-[state=open]:bg-uecg-surface data-[state=open]:border-uecg-line',
              'disabled:opacity-40 disabled:cursor-not-allowed',
              triggerClassName,
            )}
          >
            <MoreVertical className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          data-uecg-modal="open"
          className="z-[10200] min-w-[208px] max-w-[280px] bg-uecg-elevated border border-uecg-line shadow-uecg py-1 animate-[uecg-tooltip-in_120ms_var(--ease-uecg)]"
        >
          {title && (
            <Menu.Label className="px-3 pt-1.5 pb-1 text-micro font-black uppercase tracking-widest text-uecg-gray truncate">
              {title}
            </Menu.Label>
          )}
          {visible.map((item, i) => (
            <div key={`${item.label}-${i}`}>
              {item.separatorBefore && i > 0 && <Menu.Separator className="my-1 h-px bg-uecg-line" />}
              <Menu.Item
                {...item.attrs}
                disabled={item.disabled}
                onSelect={item.onSelect}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2 text-caption font-bold uppercase tracking-wider outline-none cursor-pointer select-none',
                  'data-[disabled]:opacity-45 data-[disabled]:cursor-not-allowed',
                  item.tone === 'danger'
                    ? 'text-uecg-danger data-[highlighted]:bg-uecg-danger-soft'
                    : 'text-uecg-text data-[highlighted]:bg-uecg-surface data-[highlighted]:text-uecg-blue',
                )}
              >
                {item.icon && <span className="shrink-0 [&>svg]:w-4 [&>svg]:h-4" aria-hidden="true">{item.icon}</span>}
                <span className="flex-1 min-w-0">
                  <span className="block truncate">{item.label}</span>
                  {item.hint && <span className="block text-micro font-bold normal-case tracking-normal text-uecg-gray">{item.hint}</span>}
                </span>
              </Menu.Item>
            </div>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
