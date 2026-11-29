import type { ReactNode } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { AnimatePresence, m } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/shared/utils/cn'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** Ícono en el encabezado (por ejemplo, de advertencia). */
  icon?: ReactNode
  tone?: 'default' | 'danger'
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** Bloquea cerrar (Escape, clic fuera, botón X) mientras se guarda. */
  busy?: boolean
  /** `alertdialog` para confirmaciones: el foco va a la acción y no cierra con clic fuera. */
  role?: 'dialog' | 'alertdialog'
  className?: string
}

const WIDTH = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-xl' } as const

/**
 * Diálogo modal del sistema (Radix: foco atrapado, Escape, ARIA, portal, bloqueo
 * de scroll) con la entrada suave del resto del panel. `data-uecg-modal` avisa a
 * los drawers que hay un diálogo encima, para que Escape no cierre ambos.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  tone = 'default',
  children,
  footer,
  size = 'md',
  busy = false,
  role = 'dialog',
  className,
}: DialogProps) {
  const guard = (e: Event) => {
    if (busy || role === 'alertdialog') e.preventDefault()
  }

  return (
    <RadixDialog.Root open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <AnimatePresence>
        {open && (
          <RadixDialog.Portal forceMount>
              {/* Por encima de los cajones (z-[9999]) y de sus submodales (z-[10000]): un confirm() abierto desde un cajón debe verse. */}
            <RadixDialog.Overlay asChild forceMount>
              <m.div
                className="fixed inset-0 z-[10100] bg-uecg-overlay backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              />
            </RadixDialog.Overlay>
            <RadixDialog.Content
              asChild
              forceMount
              role={role}
              data-uecg-modal="open"
              onPointerDownOutside={guard}
              onInteractOutside={guard}
              onEscapeKeyDown={(e) => busy && e.preventDefault()}
            >
              <m.div
                className={cn(
                  'fixed inset-0 m-auto h-fit max-h-[calc(100vh-2rem)] overflow-y-auto z-[10101] w-[calc(100vw-2rem)]',
                  'border border-uecg-line bg-uecg-elevated text-uecg-text shadow-uecg outline-none',
                  tone === 'danger' && 'border-t-4 border-t-uecg-danger',
                  WIDTH[size],
                  className,
                )}
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 4 }}
                transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
              >
                <div className="flex items-start gap-3 p-5 pb-3">
                  {icon && (
                    <div
                      className={cn(
                        'shrink-0 w-9 h-9 flex items-center justify-center',
                        tone === 'danger' ? 'bg-uecg-danger-soft text-uecg-danger' : 'bg-uecg-surface-tint text-uecg-blue',
                      )}
                    >
                      {icon}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <RadixDialog.Title className="text-sm font-black uppercase tracking-wider text-uecg-text">
                      {title}
                    </RadixDialog.Title>
                    {description ? (
                      <RadixDialog.Description className="mt-1.5 text-[13px] leading-relaxed text-uecg-gray">
                        {description}
                      </RadixDialog.Description>
                    ) : (
                      <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
                    )}
                  </div>
                  {role === 'dialog' && (
                    <RadixDialog.Close
                      disabled={busy}
                      aria-label="Cerrar"
                      className="shrink-0 p-1.5 text-uecg-gray hover:text-uecg-text hover:bg-uecg-surface disabled:opacity-40 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </RadixDialog.Close>
                  )}
                </div>
                {children && <div className="px-5 pb-4">{children}</div>}
                {footer && (
                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 border-t border-uecg-line bg-uecg-surface/60">
                    {footer}
                  </div>
                )}
              </m.div>
            </RadixDialog.Content>
          </RadixDialog.Portal>
        )}
      </AnimatePresence>
    </RadixDialog.Root>
  )
}
