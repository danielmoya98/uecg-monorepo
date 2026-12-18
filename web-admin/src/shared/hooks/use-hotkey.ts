import { useEffect, useRef } from 'react'
import { useHotkeyPreferences } from '../lib/hotkey-preferences'

/** ¿Equipo Apple? Ahí el modificador es ⌘; en Windows/Linux, Ctrl. */
export const isMacPlatform = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)

/** Texto del modificador para mostrar en las teclas: «⌘» en Mac, «Ctrl» en el resto. */
export const modKeyLabel = () => (isMacPlatform() ? '⌘' : 'Ctrl')

export interface HotkeyOptions {
  /** Desactiva el atajo sin quitar el hook (p. ej. botón deshabilitado). */
  enabled?: boolean
  /** Requiere Ctrl (o ⌘ en Mac), como Ctrl+S. Sin esto, no debe haber modificadores. */
  mod?: boolean
  /** Funciona aunque el foco esté en un campo de texto (útil para Ctrl+S). */
  allowInInputs?: boolean
}

const isTypingTarget = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

/**
 * Atajo de teclado de página (N = nuevo, ← → = páginas, Ctrl+S = guardar...).
 * No se dispara mientras se escribe en un campo ni con un drawer/diálogo abierto,
 * para no chocar con lo que la persona está haciendo.
 */
export function useHotkey(key: string, handler: (e: KeyboardEvent) => void, options: HotkeyOptions = {}) {
  const { enabled: enabledOption = true, mod = false, allowInInputs = false } = options
  // Preferencia personal «Activar atajos de teclado». Escape (cerrar / limpiar) no es un
  // atajo sino una salida: sigue funcionando aunque los atajos estén apagados.
  const preferenceOn = useHotkeyPreferences((s) => s.enabled)
  const enabled = enabledOption && (preferenceOn || key === 'Escape')
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!enabled || !key) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented) return
      const hasMod = e.ctrlKey || e.metaKey
      if (mod ? !hasMod : hasMod || e.altKey) return
      if (e.key.toLowerCase() !== key.toLowerCase()) return
      if (!allowInInputs && isTypingTarget(e.target)) return
      if (document.querySelector('[aria-modal="true"], [role="dialog"][data-state="open"]')) return
      handlerRef.current(e)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key, enabled, mod, allowInInputs])
}
