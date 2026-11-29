import { useEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'framer-motion'
import { cn } from '@/shared/utils/cn'

interface AnimatedNumberProps {
  value: number
  /** Duración en segundos (por defecto 0,7 s). */
  duration?: number
  className?: string
  format?: (n: number) => string
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString('es-BO')
const IS_TEST = import.meta.env.MODE === 'test'

/**
 * Número que cuenta desde su valor anterior (0 al montarse) hasta el nuevo.
 * El DOM siempre arranca con el valor final (lectores de pantalla, tests, sin JS) y
 * la animación solo escribe el texto intermedio; con "reducir movimiento" no anima.
 */
export function AnimatedNumber({ value, duration = 0.7, className, format = defaultFormat }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const reduce = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    const start = from.current
    from.current = value
    if (!el || reduce || IS_TEST || start === value) {
      if (el) el.textContent = format(value)
      return
    }
    const controls = animate(start, value, {
      duration,
      ease: [0.25, 1, 0.5, 1],
      onUpdate: (n) => {
        el.textContent = format(n)
      },
    })
    return () => controls.stop()
  }, [value, duration, reduce, format])

  return (
    <span ref={ref} className={cn('tabular-nums', className)} aria-label={format(value)}>
      {format(value)}
    </span>
  )
}
