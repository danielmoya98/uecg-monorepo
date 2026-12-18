import React from 'react'
import { useHotkeyPreferences } from '../lib/hotkey-preferences'

export interface SwissKbdProps {
  children: React.ReactNode
  className?: string
  /**
   * `default`: sobre fondos claros/tarjetas (sigue el tema claro u oscuro).
   * `inverse`: sobre un botón de color sólido (oscuro, primario, ámbar...): tecla
   * translúcida con texto del color del botón, igual en ambos temas.
   */
  tone?: 'default' | 'inverse'
  /**
   * Visible aunque «Mostrar teclas en los botones» esté apagado (tooltips y la ayuda «?»:
   * ahí la tecla es la explicación, no un adorno). Se oculta si los atajos están apagados.
   */
  always?: boolean
}

const BASE =
  'hidden sm:inline-flex items-center justify-center tabular-nums text-micro font-black uppercase tracking-wider px-1.5 py-0.5 border select-none pointer-events-none'

const TONES = {
  default:
    'border-uecg-line bg-gray-100 text-uecg-gray dark:bg-uecg-surface dark:border-uecg-line-strong dark:text-uecg-text shadow-[1px_1px_0px_0px_rgba(0,0,0,0.12)]',
  inverse: 'border-current/40 bg-current/15 text-current',
} as const

/**
 * Insignia de atajo de teclado geométrica estilo Swiss Brutalism.
 */
export function SwissKbd({ children, className = '', tone = 'default', always = false }: SwissKbdProps) {
  // Preferencia «Mostrar teclas en los botones»: ocultarlas no apaga los atajos.
  const showKeys = useHotkeyPreferences((s) => s.showKeys)
  const enabled = useHotkeyPreferences((s) => s.enabled)
  if (always ? !enabled : !showKeys) return null
  return <kbd className={`${BASE} ${TONES[tone]} ${className}`}>{children}</kbd>
}

export default SwissKbd
