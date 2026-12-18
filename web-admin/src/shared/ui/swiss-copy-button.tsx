import React, { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { MorphIcon } from './morph-icon'
import { toast } from 'sonner'
import { Tooltip } from './tooltip'

export interface SwissCopyButtonProps {
  text: string
  label?: string
  successMessage?: string
  className?: string
  size?: number
}

/**
 * Botón de copiado con morphing elástico (Copy ⇄ Check) y feedback háptico/toast.
 */
export function SwissCopyButton({
  text,
  label,
  successMessage = 'Copiado al portapapeles',
  className = '',
  size = 13,
}: SwissCopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success(successMessage, { duration: 1800 })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('No se pudo copiar al portapapeles')
    }
  }

  return (
    <Tooltip content={`Copiar: ${text}`}>
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 px-2 py-1 border border-uecg-line bg-gray-50 dark:bg-uecg-surface dark:border-uecg-line-strong hover:bg-gray-100 dark:hover:bg-uecg-line-strong text-uecg-gray dark:text-uecg-text hover:text-uecg-dark dark:hover:text-white transition-colors cursor-pointer text-micro font-bold uppercase tracking-wider select-none ${className}`}
      >
        <MorphIcon
          icon={copied ? Check : Copy}
          size={size}
          strokeWidth={2}
          className={copied ? 'text-emerald-600 dark:text-emerald-400' : 'text-uecg-gray'}
        />
        {label && <span>{copied ? '¡Copiado!' : label}</span>}
      </button>
    </Tooltip>
  )
}
export default SwissCopyButton
