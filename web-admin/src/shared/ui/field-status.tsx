import { AlertTriangle, Check, CircleAlert, Loader2 } from 'lucide-react'

export interface FieldStatusValue {
  tone: 'checking' | 'ok' | 'warning' | 'error'
  message: string
}

interface FieldStatusProps {
  /** Para `aria-describedby` del campo. */
  id?: string
  /** Error de validación: tiene prioridad sobre lo demás. */
  error?: string
  /** Resultado de una verificación en vivo, o ✓ de un campo clave. */
  status?: FieldStatusValue | null
  /** Ayuda cuando no hay nada que avisar. */
  hint?: string
}

const TONES = {
  checking: { Icon: Loader2, className: 'text-uecg-gray' },
  ok: { Icon: Check, className: 'text-uecg-success' },
  warning: { Icon: AlertTriangle, className: 'text-uecg-warning' },
  error: { Icon: CircleAlert, className: 'text-uecg-danger' },
} as const

/** Mensaje debajo de un campo (DECISIONES_UX §15.3): error, verificación en vivo, ✓ o ayuda. */
export function FieldStatus({ id, error, status, hint }: FieldStatusProps) {
  const shown: FieldStatusValue | null = error ? { tone: 'error', message: error } : (status ?? null)
  if (!shown) return hint ? <p id={id} className="mt-1.5 text-micro text-uecg-gray">{hint}</p> : null
  const { Icon, className } = TONES[shown.tone]
  return (
    <p id={id} role={shown.tone === 'error' ? 'alert' : 'status'} className={`mt-1.5 flex items-start gap-1.5 text-micro font-bold ${className}`}>
      <Icon className={`mt-px h-3.5 w-3.5 shrink-0 ${shown.tone === 'checking' ? 'animate-spin' : ''}`} aria-hidden />
      <span>{shown.message}</span>
    </p>
  )
}

export default FieldStatus
