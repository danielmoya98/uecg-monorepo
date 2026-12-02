import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Loader2, MoreHorizontal, type LucideIcon } from 'lucide-react'
import { PageHeaderButton, type PageHeaderButtonProps } from './page-header'

/** Opción dentro de un menú de la cabecera. */
export interface PageHeaderMenuItem {
  key: string
  label: string
  /** Texto de ayuda bajo la opción (p. ej. por qué está deshabilitada). */
  hint?: string
  icon?: LucideIcon
  /** Contador (pendientes); se muestra si es mayor que 0. */
  badge?: number
  disabled?: boolean
  onSelect: () => void
}

/** Acción de la cabecera: un botón directo o un grupo de opciones. */
export type PageHeaderAction =
  | {
      key: string
      label: string
      icon?: LucideIcon
      variant?: PageHeaderButtonProps['variant']
      badge?: number
      disabled?: boolean
      isLoading?: boolean
      onClick: () => void
      items?: never
    }
  | {
      key: string
      label: string
      icon?: LucideIcon
      variant?: PageHeaderButtonProps['variant']
      badge?: number
      isLoading?: boolean
      items: PageHeaderMenuItem[]
      onClick?: never
    }

/** Con tres acciones o más, la cabecera las agrupa en un solo menú. */
export const PAGE_HEADER_GROUP_FROM = 3

const MENU_WIDTH = 288

function Badge({ count, floating = false }: { count?: number; floating?: boolean }) {
  if (!count || count <= 0) return null
  const text = count > 99 ? '99+' : String(count)
  return floating ? (
    <span
      aria-hidden="true"
      className="absolute -top-2 -right-2 min-w-6 h-6 px-1 bg-red-600 text-white font-black text-micro flex items-center justify-center border-2 border-white dark:border-uecg-card shadow-md"
    >
      {text}
    </span>
  ) : (
    <span className="ml-auto shrink-0 min-w-5 h-5 px-1 bg-red-600 text-white font-black text-micro flex items-center justify-center">
      {text}
    </span>
  )
}

/** Botón de la cabecera que despliega un menú (en un portal: el header recorta su contenido). */
export function PageHeaderMenu({
  label,
  icon,
  variant = 'secondary',
  badge,
  isLoading = false,
  sections,
  id,
}: {
  label: string
  icon?: LucideIcon
  variant?: PageHeaderButtonProps['variant']
  badge?: number
  isLoading?: boolean
  /** Grupos de opciones; un título opcional separa cada grupo. */
  sections: Array<{ title?: string; items: PageHeaderMenuItem[] }>
  id?: string
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useLayoutEffect(() => {
    if (!open || !ref.current) return
    const place = () => {
      const r = ref.current!.getBoundingClientRect()
      const width = Math.min(MENU_WIDTH, window.innerWidth - 16)
      // Alineado al borde derecho del botón; si no cabe (botón a la izquierda,
      // en pantallas angostas), al borde izquierdo.
      const rightAligned = r.right - width
      const left = rightAligned >= 8 ? rightAligned : r.left
      setPos({
        top: r.bottom + 8,
        left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      const t = e.target as Node
      if (ref.current?.contains(t) || menuRef.current?.contains(t)) return
      setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div ref={ref} className="relative w-full sm:w-auto">
      <PageHeaderButton
        id={id}
        onClick={() => setOpen((v) => !v)}
        icon={isLoading ? Loader2 : icon}
        variant={variant}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          {label}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </PageHeaderButton>
      <Badge count={badge} floating />
      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: Math.min(MENU_WIDTH, window.innerWidth - 16) }}
            className="z-[1000] border border-uecg-line bg-uecg-card shadow-xl max-h-[70vh] overflow-y-auto"
          >
            {sections.map((section, i) => (
              <div key={section.title ?? i} className="border-b last:border-b-0 border-uecg-line">
                {section.title && (
                  <p className="px-4 pt-3 pb-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
                    {section.title}
                  </p>
                )}
                {section.items.map((it) => {
                  const Icon = it.icon
                  return (
                    <button
                      key={it.key}
                      type="button"
                      role="menuitem"
                      disabled={it.disabled}
                      onClick={() => {
                        setOpen(false)
                        it.onSelect()
                      }}
                      className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {Icon && <Icon className="w-4 h-4 mt-0.5 shrink-0 text-uecg-blue" aria-hidden="true" />}
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-black uppercase tracking-wider text-uecg-dark dark:text-uecg-text">
                          {it.label}
                        </span>
                        {it.hint && <span className="block text-caption text-uecg-gray mt-0.5">{it.hint}</span>}
                      </span>
                      <Badge count={it.badge} />
                    </button>
                  )
                })}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}

/**
 * Acciones de la cabecera de una página. Hasta dos se muestran como botones;
 * con tres o más se agrupan en un único menú «Acciones» para no apilar botones.
 */
export function PageHeaderActions({ actions }: { actions: PageHeaderAction[] }) {
  if (actions.length === 0) return null

  if (actions.length >= PAGE_HEADER_GROUP_FROM) {
    const total = actions.reduce((n, a) => n + (a.badge ?? 0), 0)
    const sections = [
      // Las acciones directas van juntas al principio; cada grupo, con su título.
      { items: actions.filter((a) => !a.items).map(toItem) },
      ...actions.filter((a) => a.items).map((a) => ({ title: a.label, items: a.items! })),
    ].filter((s) => s.items.length > 0)
    return (
      <PageHeaderMenu
        id="btn-page-actions"
        label="Acciones"
        icon={MoreHorizontal}
        variant="dark"
        badge={total}
        isLoading={actions.some((a) => a.isLoading)}
        sections={sections}
      />
    )
  }

  return (
    <>
      {actions.map((a) =>
        a.items ? (
          <PageHeaderMenu
            key={a.key}
            id={`btn-${a.key}`}
            label={a.label}
            icon={a.icon}
            variant={a.variant}
            badge={a.badge}
            isLoading={a.isLoading}
            sections={[{ items: a.items }]}
          />
        ) : (
          <div key={a.key} className="relative w-full sm:w-auto">
            <PageHeaderButton
              id={`btn-${a.key}`}
              onClick={a.onClick}
              icon={a.icon}
              variant={a.variant ?? 'secondary'}
              disabled={a.disabled}
              isLoading={a.isLoading}
            >
              {a.label}
            </PageHeaderButton>
            <Badge count={a.badge} floating />
          </div>
        ),
      )}
    </>
  )
}

function toItem(a: PageHeaderAction): PageHeaderMenuItem {
  return {
    key: a.key,
    label: a.label,
    icon: a.icon,
    badge: a.badge,
    disabled: 'disabled' in a ? a.disabled : undefined,
    onSelect: a.onClick!,
  }
}
