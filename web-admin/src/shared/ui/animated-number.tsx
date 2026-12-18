import { useEffect, useRef } from 'react'
import { animate, useReducedMotionConfig } from 'framer-motion'
import { cn } from '@/shared/utils/cn'

interface AnimatedNumberProps {
  value: number
  /** Duración en segundos (por defecto 0,7 s). */
  duration?: number
  className?: string
  format?: (n: number) => string
  /** Texto pegado al número, p. ej. «%». No se anima. */
  suffix?: string
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString('es-BO')
const IS_TEST = import.meta.env.MODE === 'test'

/**
 * Número que cuenta desde su valor anterior (0 al montarse) hasta el nuevo.
 * El DOM siempre arranca con el valor final (lectores de pantalla, tests, sin JS) y
 * la animación solo escribe el texto intermedio. No anima si la persona eligió
 * «Reducidas» en Preferencias → Animaciones, o si el sistema pide reducir movimiento.
 */
export function AnimatedNumber({ value, duration = 0.7, className, format = defaultFormat, suffix = '' }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  // Respeta el <MotionConfig reducedMotion> de app.tsx (preferencia personal + sistema).
  const reduce = useReducedMotionConfig()

  useEffect(() => {
    const el = ref.current
    // `from` guarda el último valor que se pintó de verdad: si el efecto se cancela antes
    // de animar (StrictMode lo monta dos veces en desarrollo), la siguiente pasada sigue
    // contando desde ahí en vez de saltar directo al final.
    const start = from.current
    if (!el || reduce || IS_TEST || start === value) {
      from.current = value
      if (el) el.textContent = format(value) + suffix
      return
    }
    const controls = animate(start, value, {
      duration,
      ease: [0.25, 1, 0.5, 1],
      onUpdate: (n) => {
        from.current = n
        el.textContent = format(n) + suffix
      },
      onComplete: () => {
        from.current = value
      },
    })
    return () => controls.stop()
  }, [value, duration, reduce, format, suffix])

  return (
    <span ref={ref} className={cn('tabular-nums', className)} aria-label={format(value) + suffix}>
      {format(value) + suffix}
    </span>
  )
}

/**
 * Cifra de un indicador: anima si es un número y muestra el texto tal cual si no lo es
 * (p. ej. «—» cuando todavía no hay dato).
 */
export function MetricValue({ value, suffix }: { value: React.ReactNode; suffix?: string }) {
  if (typeof value === 'number' && Number.isFinite(value)) return <AnimatedNumber value={value} suffix={suffix} />
  return <>{value ?? '—'}</>
}
