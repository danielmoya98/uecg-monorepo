import { useId } from 'react'
import { cn } from '@/shared/utils/cn'
import { Spinner } from './spinner'

export interface SwissSwitchProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** Guardando el cambio: se bloquea y lo indica. */
  saving?: boolean
  /** Texto del estado (por defecto «Encendido» / «Apagado»). */
  onText?: string
  offText?: string
  className?: string
}

/**
 * Interruptor para una opción que se guarda al tocarla (DECISIONES_UX §12). El estado va
 * siempre con texto: no depende solo del color. Para ofrecer «Deshacer», usar `offerUndo`.
 */
export function SwissSwitch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  saving = false,
  onText = 'Encendido',
  offText = 'Apagado',
  className,
}: SwissSwitchProps) {
  const id = useId()
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-xs font-black text-uecg-text">
          {label}
        </label>
        {description && (
          <p id={`${id}-hint`} className="mt-0.5 text-caption leading-relaxed text-uecg-gray">
            {description}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <span aria-hidden="true" className={cn('text-caption font-bold', checked ? 'text-uecg-success' : 'text-uecg-gray')}>
          {saving ? <Spinner size="sm" label="" /> : checked ? onText : offText}
        </span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-describedby={description ? `${id}-hint` : undefined}
          aria-busy={saving || undefined}
          disabled={disabled || saving}
          onClick={() => onChange(!checked)}
          className={cn(
            'relative h-7 w-12 border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
            checked ? 'border-green-700 bg-green-700' : 'border-uecg-line-strong bg-uecg-surface',
          )}
        >
          <span
            className={cn(
              'absolute left-1 top-1 h-[18px] w-[18px] transition-transform duration-150',
              checked ? 'translate-x-5 bg-[#ffffff]' : 'bg-uecg-gray',
            )}
          />
        </button>
      </div>
    </div>
  )
}
