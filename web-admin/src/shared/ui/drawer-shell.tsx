import React, { useEffect, useId } from 'react'
import { confirmDrawerClose, dirtySources, UnsavedScopeContext } from '@/shared/lib/unsaved-changes'
import { createPortal } from 'react-dom'
import { m, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'

export type DrawerHeaderVariant = 'default' | 'dark' | 'danger' | 'success' | 'warning' | 'blue' | 'custom'

export interface DrawerHeaderProps {
  title: string
  kicker?: string
  icon?: React.ReactNode | string
  variant?: DrawerHeaderVariant
  onClose: () => void
  isSubmitting?: boolean
  showCloseButton?: boolean
  className?: string
}

export function DrawerHeader({
  title,
  kicker = 'GESTIÓN INSTITUCIONAL',
  icon,
  variant = 'default',
  onClose,
  isSubmitting = false,
  showCloseButton = true,
  className = '',
}: DrawerHeaderProps) {
  const variantStyles = {
    default: {
      container: 'bg-uecg-dark text-white border-b border-blue-950/40 dark:bg-uecg-card dark:border-uecg-line shadow-sm',
      iconBox: 'bg-uecg-blue dark:bg-blue-600 text-white shadow-sm',
      kickerColor: 'text-blue-300 dark:text-blue-400',
    },
    dark: {
      container: 'bg-uecg-dark text-white border-b border-blue-950/40 dark:bg-uecg-card dark:border-uecg-line shadow-sm',
      iconBox: 'bg-uecg-blue dark:bg-blue-600 text-white shadow-sm',
      kickerColor: 'text-blue-300 dark:text-blue-400',
    },
    blue: {
      container: 'bg-blue-700 text-white border-b border-blue-800 dark:bg-uecg-info-soft dark:border-blue-900/60 shadow-sm',
      iconBox: 'bg-blue-600 dark:bg-blue-500 text-white shadow-sm',
      kickerColor: 'text-blue-200 dark:text-blue-300',
    },
    danger: {
      container: 'bg-red-600 text-white border-b border-red-700 dark:bg-uecg-danger-soft dark:border-red-900/60 shadow-sm',
      iconBox: 'bg-red-700 dark:bg-red-600 text-white shadow-sm',
      kickerColor: 'text-red-200 dark:text-red-300',
    },
    success: {
      container: 'bg-emerald-700 text-white border-b border-emerald-800 dark:bg-uecg-success-soft dark:border-emerald-900/60 shadow-sm',
      iconBox: 'bg-emerald-600 dark:bg-emerald-500 text-white shadow-sm',
      kickerColor: 'text-emerald-200 dark:text-emerald-300',
    },
    warning: {
      container: 'bg-amber-600 text-white border-b border-amber-700 dark:bg-uecg-warning-soft dark:border-amber-900/60 shadow-sm',
      iconBox: 'bg-amber-700 dark:bg-amber-600 text-white shadow-sm',
      kickerColor: 'text-amber-200 dark:text-amber-300',
    },
    custom: {
      container: '',
      iconBox: '',
      kickerColor: '',
    },
  }[variant]

  return (
    <div
      className={`flex items-center justify-between p-6 relative overflow-hidden shrink-0 select-none ${variantStyles.container} ${className}`}
    >
      {/* 📐 Patrones geométricos estilo Bauhaus en marca de agua */}
      <div
        className="absolute -right-8 -top-8 w-24 h-24 border-[6px] border-white/10 rounded-none rotate-45 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute right-12 -bottom-4 w-12 h-12 bg-white/10 -rotate-12 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute left-1/2 bottom-0 w-8 h-2 bg-white/10 pointer-events-none"
        aria-hidden="true"
      />

      {/* Identidad / Título */}
      <div className="relative z-10 flex items-center gap-4">
        {icon && (
          <div
            className={`w-10 h-10 flex items-center justify-center text-lg font-black shrink-0 ${variantStyles.iconBox}`}
          >
            {typeof icon === 'string' ? icon.toUpperCase() : icon}
          </div>
        )}
        <div>
          {kicker && (
            <span
              className={`label-swiss !mb-0 !text-micro font-black tracking-widest uppercase block ${variantStyles.kickerColor}`}
            >
              {kicker}
            </span>
          )}
          <h2
            id="drawer-title"
            className="text-xl font-black uppercase tracking-tighter mt-0.5 text-white leading-tight"
          >
            {title}
          </h2>
        </div>
      </div>

      {/* Botón de Cierre X accesible con Hotkey ESC */}
      {showCloseButton && (
        <div className="flex items-center gap-2 relative z-10">
          <kbd className="hidden sm:inline-flex items-center justify-center font-mono text-micro font-black uppercase tracking-wider px-1.5 py-0.5 border border-white/20 bg-white/10 text-white/80 select-none pointer-events-none">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 text-white/70 hover:text-white transition-colors focus:outline-none disabled:opacity-50 bg-white/10 hover:bg-white/20 rounded-full cursor-pointer"
            aria-label="Cerrar cajón (ESC)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  )
}


export interface DrawerShellProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  title?: string
  kicker?: string
  icon?: React.ReactNode | string
  header?: React.ReactNode
  headerVariant?: DrawerHeaderVariant
  maxWidth?: string
  isSubmitting?: boolean
  showCloseButton?: boolean
  className?: string
  overlayClassName?: string
}

export function DrawerShell({
  isOpen,
  onClose,
  children,
  title,
  kicker,
  icon,
  header,
  headerVariant = 'default',
  maxWidth = 'max-w-[420px]',
  isSubmitting = false,
  showCloseButton = true,
  className = '',
  overlayClassName = '',
}: DrawerShellProps) {
  // Los formularios de adentro marcan sus cambios con useUnsavedChanges; ✕, Esc y el
  // clic afuera preguntan antes de descartarlos (DECISIONES_UX §12).
  const scope = useId()
  const requestClose = React.useCallback(() => {
    if (dirtySources(scope).length === 0) return onClose()
    void confirmDrawerClose(scope).then((canClose) => {
      if (canClose) onClose()
    })
  }, [scope, onClose])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Con un diálogo abierto encima, Escape solo cierra el diálogo.
      if (document.querySelector('[data-uecg-modal="open"]')) return
      if (event.key === 'Escape' && isOpen && !isSubmitting) {
        requestClose()
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, isSubmitting, requestClose])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] flex justify-end overflow-hidden pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-title"
        >
          {/* Overlay suizo interactivo optimizado para GPU (Sin backdrop-blur costoso) */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={`absolute inset-0 bg-uecg-dark/70 will-change-[opacity] transform-gpu cursor-pointer ${overlayClassName}`}
            onClick={!isSubmitting ? requestClose : undefined}
          />

          {/* Panel Lateral Drawer Suizo Brutalista */}
          <m.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280, mass: 0.7 }}
            className={`relative h-full w-full ${maxWidth} border-l border-uecg-line bg-white dark:bg-uecg-card text-uecg-text shadow-2xl flex flex-col z-10 will-change-transform transform-gpu ${className}`}
          >

            {/* Header del Drawer */}
            {header !== undefined ? (
              header
            ) : title ? (
              <DrawerHeader
                title={title}
                kicker={kicker}
                icon={icon}
                variant={headerVariant}
                onClose={requestClose}
                isSubmitting={isSubmitting}
                showCloseButton={showCloseButton}
              />
            ) : null}

            {/* Cuerpo: ocupa solo el alto bajo el encabezado. Si el contenido no
                trae su propia zona con scroll, desplaza aquí y el pie no queda
                fuera de la pantalla. */}
            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar">
              <UnsavedScopeContext.Provider value={scope}>{children}</UnsavedScopeContext.Provider>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
/**
 * Cuerpo estándar de un drawer/modal: desplazable y con el mismo espaciado
 * en todos los módulos (16px en móvil, 24px desde 640px).
 */
export function DrawerBody({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 ${className}`}>
      {children}
    </div>
  )
}

/**
 * Pie de acciones de un drawer (Cancelar / Guardar...). Queda pegado al fondo
 * mientras el contenido desplaza, así los botones siempre están a la vista.
 * Va como último hijo del contenido con scroll (DrawerBody o un contenedor con
 * `p-4 sm:p-6`): los márgenes negativos lo llevan de borde a borde.
 */
export function DrawerActions({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={`sticky -bottom-4 sm:-bottom-6 z-10 -mx-4 -mb-4 sm:-mx-6 sm:-mb-6 px-4 sm:px-6 py-4 border-t border-uecg-line bg-uecg-surface ${className}`}
    >
      {children}
    </div>
  )
}

export default DrawerShell
