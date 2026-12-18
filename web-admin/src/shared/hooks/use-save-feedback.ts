import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Estados del botón de guardar (DECISIONES_UX §12, «Estados de botón»):
 * «Guardar» → «Guardando…» → «✓ Guardado» (1,5 s) → normal. Si falla, vuelve
 * a normal y el mensaje lo muestra el aviso de error.
 */
export const SAVED_FLASH_MS = 1500
/** En un drawer que se cierra al guardar: cuánto se ve «✓ Guardado» antes de cerrar. */
export const SAVED_CLOSE_MS = 900

export type SaveStatus = 'idle' | 'saving' | 'saved'

/**
 * Para guardados que no cierran nada (configuración, planilla de notas):
 * `track(promesa)` marca «Guardando…» y, si sale bien, «✓ Guardado» por 1,5 s.
 * Un error devuelve `undefined` (el aviso de error ya lo muestra la mutación).
 */
export function useSaveFeedback(ms = SAVED_FLASH_MS) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const track = useCallback(
    async <T,>(work: Promise<T>): Promise<T | undefined> => {
      window.clearTimeout(timer.current)
      setStatus('saving')
      try {
        const result = await work
        setStatus('saved')
        timer.current = window.setTimeout(() => setStatus('idle'), ms)
        return result
      } catch {
        setStatus('idle')
        return undefined
      }
    },
    [ms],
  )

  return { status, saving: status === 'saving', saved: status === 'saved', track }
}

/**
 * Cierre con un respiro: el drawer muestra «✓ Guardado» y se cierra solo.
 * `cancel()` (al cerrar a mano o abrir otro registro) evita que el cierre
 * pendiente se lleve el drawer recién abierto.
 */
export function useDelayedClose(close: () => void, ms = SAVED_CLOSE_MS) {
  const timer = useRef<number | undefined>(undefined)
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const cancel = useCallback(() => window.clearTimeout(timer.current), [])
  const closeSoon = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => closeRef.current(), ms)
  }, [ms])

  return { closeSoon, cancel }
}

/**
 * Para un drawer con su propia mutación: `done()` en el `onSuccess` muestra
 * «✓ Guardado» y cierra después de `ms`. Al abrir o cerrar el drawer se limpia
 * (no queda «Guardado» al volver a abrirlo ni un cierre pendiente).
 */
export function useSaveAndClose(isOpen: boolean, onClose: () => void, ms = SAVED_CLOSE_MS) {
  const [saved, setSaved] = useState(false)
  const [openedAs, setOpenedAs] = useState(isOpen)
  const { closeSoon, cancel } = useDelayedClose(onClose, ms)

  // Abrir o cerrar reinicia el estado (en el mismo render, sin efecto intermedio).
  if (openedAs !== isOpen) {
    setOpenedAs(isOpen)
    setSaved(false)
  }
  // Cerrar a mano (Escape, Cancelar) descarta el cierre pendiente.
  useEffect(() => cancel, [isOpen, cancel])

  const done = useCallback(() => {
    setSaved(true)
    closeSoon()
  }, [closeSoon])

  return { saved, done }
}
