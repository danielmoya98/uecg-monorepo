import { forwardRef, useState, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/shared/utils/cn'

export interface SwissTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Muestra «n / máximo» bajo el campo (requiere `maxLength`). */
  showCount?: boolean
  /** Mensaje de error: marca el campo y se anuncia a lectores de pantalla. */
  error?: string
  /** Clases del contenedor. `className` se aplica al `<textarea>`. */
  wrapperClassName?: string
}

/**
 * Área de texto del sistema (DECISIONES_UX §11.5): mismo estilo que los demás campos
 * (`uecg-field`), contador de caracteres opcional y estado de error.
 */
export const SwissTextarea = forwardRef<HTMLTextAreaElement, SwissTextareaProps>(function SwissTextarea(
  { className, wrapperClassName, showCount, error, maxLength, onChange, id, ...props },
  ref,
) {
  const controlled = props.value !== undefined
  const [typed, setTyped] = useState(String(props.defaultValue ?? ''))
  const length = controlled ? String(props.value ?? '').length : typed.length
  const counter = showCount && maxLength
  const errorId = error && id ? `${id}-error` : undefined

  const textarea = (
    <textarea
      {...props}
      ref={ref}
      id={id}
      maxLength={maxLength}
      aria-invalid={error ? true : props['aria-invalid']}
      aria-describedby={errorId ?? props['aria-describedby']}
      onChange={(e) => {
        if (!controlled) setTyped(e.target.value)
        onChange?.(e)
      }}
      className={cn('uecg-field resize-y', className)}
    />
  )
  if (!counter && !error) return textarea
  return (
    <div className={wrapperClassName}>
      {textarea}
      <div className="mt-1 flex items-start justify-between gap-2 text-micro">
        <span id={errorId} className="font-bold text-uecg-danger" role={error ? 'alert' : undefined}>
          {error}
        </span>
        {counter && (
          <span className={cn('tabular-nums text-uecg-gray', length >= maxLength && 'text-uecg-danger font-bold')}>
            {length} / {maxLength}
          </span>
        )}
      </div>
    </div>
  )
})

export default SwissTextarea
