import { useEffect, useRef, useState } from 'react'

interface Options {
  count: number
  /** Valida un paso antes de pasar al siguiente; `false` no deja avanzar. */
  validate: (step: number) => Promise<boolean> | boolean
  /** Se puede ir a cualquier paso desde el inicio (formularios ya cargados con datos). */
  free?: boolean
}

/**
 * Navegación de un formulario por pasos (1…count). Volver siempre se puede y no pierde
 * nada; al avanzar se validan los pasos que se saltan y se queda en el primero con error.
 */
export function useFormSteps({ count, validate, free = false }: Options) {
  const [step, setStep] = useState(1)
  const [furthest, setFurthest] = useState(free ? count : 1)
  /** Contenedor del formulario: ahí se busca el primer error y se sube al cambiar de paso. */
  const [container, setContainer] = useState<HTMLElement | null>(null)
  /** Veces que se intentó avanzar con errores: vuelve a llevar el foco aunque no cambie el paso. */
  const [failures, setFailures] = useState(0)
  const shown = useRef({ step, failures })

  useEffect(() => {
    const before = shown.current
    if (before.step === step && before.failures === failures) return
    shown.current = { step, failures }
    const invalid = container?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (invalid) invalid.focus()
    else if (before.step !== step) container?.scrollIntoView?.({ block: 'start' })
  }, [step, failures, container])

  const show = (target: number) => {
    const next = Math.min(Math.max(target, 1), count)
    setStep(next)
    setFurthest((f) => Math.max(f, next))
  }

  const goTo = async (target: number) => {
    for (let s = step; s < Math.min(target, count); s++) {
      if (!(await validate(s))) {
        setFailures((n) => n + 1)
        return show(s)
      }
    }
    show(target)
  }

  return {
    step,
    isLast: step === count,
    canGoTo: (id: number) => id <= furthest,
    /** Va a un paso validando los intermedios. */
    goTo,
    /** Va a un paso sin validar (error al enviar, borrador recuperado). */
    show,
    next: () => void goTo(step + 1),
    back: () => show(step - 1),
    reset: () => {
      setStep(1)
      setFurthest(free ? count : 1)
    },
    setContainer,
  }
}
