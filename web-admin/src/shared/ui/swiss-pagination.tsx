import { m } from 'framer-motion'
import { SwissKbd } from './swiss-kbd'
import { useHotkey } from '../hooks/use-hotkey'

export interface SwissPaginationProps {
  page: number
  totalPages: number
  totalItems?: number
  itemLabel?: string
  onPageChange: (newPage: number) => void
  className?: string
}

export function SwissPagination({
  page,
  totalPages,
  totalItems,
  itemLabel = 'registros',
  onPageChange,
  className = '',
}: SwissPaginationProps) {
  const currentTotalPages = Math.max(1, totalPages || 1)
  // ← → cambian de página, como indican las teclas de los botones.
  useHotkey('ArrowLeft', () => onPageChange(page - 1), { enabled: page > 1 })
  useHotkey('ArrowRight', () => onPageChange(page + 1), { enabled: page < currentTotalPages })

  return (
    <div
      className={`flex flex-col sm:flex-row justify-between items-center gap-4 pt-2 border-t border-uecg-line ${className}`}
    >
      <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest text-center sm:text-left">
        Mostrando página {page} de {currentTotalPages}
        {totalItems !== undefined && ` • Total: ${totalItems} ${itemLabel}`}
      </span>
      <div className="flex shrink-0 items-center">
        <m.button
          type="button"
          whileTap={page > 1 ? { scale: 0.95 } : undefined}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Ir a la página anterior"
          className="px-3 py-1.5 border border-uecg-line bg-white text-micro font-bold uppercase tracking-widest text-uecg-text hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1.5 select-none"
        >
          <SwissKbd className="text-micro px-1 py-0 opacity-60">←</SwissKbd>
          <span>Anterior</span>
        </m.button>
        <span className="px-3 py-1.5 bg-uecg-blue text-white border border-uecg-blue text-micro font-bold uppercase tracking-widest select-none flex items-center justify-center min-w-[60px]">
          {page} / {currentTotalPages}
        </span>
        <m.button
          type="button"
          whileTap={page < currentTotalPages ? { scale: 0.95 } : undefined}
          onClick={() => onPageChange(Math.min(currentTotalPages, page + 1))}
          disabled={page >= currentTotalPages}
          aria-label="Ir a la página siguiente"
          className="px-3 py-1.5 border border-uecg-line border-l-0 bg-white text-micro font-bold uppercase tracking-widest text-uecg-text hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1.5 select-none"
        >
          <span>Siguiente</span>
          <SwissKbd className="text-micro px-1 py-0 opacity-60">→</SwissKbd>
        </m.button>
      </div>
    </div>
  )
}
export default SwissPagination
