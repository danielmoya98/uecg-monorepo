import React from 'react'
import { m, AnimatePresence } from 'framer-motion'
import { Trash2, X, CheckSquare, Download, AlertTriangle } from 'lucide-react'
import { SwissKbd } from './swiss-kbd'
import { useHotkey } from '../hooks/use-hotkey'
import { Tooltip } from './tooltip'

export interface SwissBatchAction {
  label: string
  icon?: React.ComponentType<{ className?: string }>
  variant?: 'danger' | 'primary' | 'secondary'
  onClick: () => void
  isLoading?: boolean
}

export interface SwissBatchActionBarProps {
  selectedCount: number
  itemLabel?: string
  onClear: () => void
  actions?: SwissBatchAction[]
  onDelete?: () => void
  onExport?: () => void
  isDeleting?: boolean
}

/**
 * Barra flotante brutalista suiza para acciones masivas en tablas (Batch Actions).
 */
export function SwissBatchActionBar({
  selectedCount,
  itemLabel = 'registros',
  onClear,
  actions = [],
  onDelete,
  onExport,
  isDeleting = false,
}: SwissBatchActionBarProps) {
  const isVisible = selectedCount > 0
  // ESC limpia la selección (si no hay un drawer abierto ni se está escribiendo).
  useHotkey('Escape', onClear, { enabled: isVisible })

  return (
    <AnimatePresence>
      {isVisible && (
        <m.div
          initial={{ y: 80, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 80, opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-uecg-dark dark:bg-black text-white px-5 py-3 border border-white/20 dark:border-uecg-line-strong shadow-2xl select-none max-w-[90vw]"
        >
          <div className="flex items-center gap-2 border-r border-white/20 pr-4">
            <CheckSquare className="w-4 h-4 text-uecg-blue dark:text-blue-400" />
            <span className="text-xs font-black uppercase tracking-wider">
              {selectedCount}{' '}
              <span className="text-micro font-bold text-white/60 lowercase">
                {itemLabel}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onDelete && (
              <m.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={onDelete}
                disabled={isDeleting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-micro font-black uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <AlertTriangle className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{isDeleting ? 'Eliminando...' : 'Eliminar'}</span>
              </m.button>
            )}

            {onExport && (
              <m.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={onExport}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-micro font-black uppercase tracking-widest transition-colors cursor-pointer border border-white/10"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar</span>
              </m.button>
            )}

            {actions.map((act, idx) => {
              const Icon = act.icon
              return (
                <m.button
                  key={`batch-act-${idx}`}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={act.onClick}
                  disabled={act.isLoading}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-micro font-black uppercase tracking-widest transition-colors cursor-pointer ${
                    act.variant === 'danger'
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : act.variant === 'primary'
                        ? 'bg-uecg-blue hover:bg-blue-600 text-white'
                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  <span>{act.label}</span>
                </m.button>
              )
            })}

            <Tooltip content={"Cancelar selección (ESC)"}>
              <button
                type="button"
                onClick={onClear}
                className="flex items-center gap-1 px-2.5 py-1.5 hover:bg-white/10 text-white/60 hover:text-white text-micro font-bold uppercase tracking-widest transition-colors cursor-pointer ml-1"
              >
                <X className="w-3.5 h-3.5" />
                <SwissKbd tone="inverse" className="text-micro opacity-80">
                  ESC
                </SwissKbd>
              </button>
            </Tooltip>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
export default SwissBatchActionBar
