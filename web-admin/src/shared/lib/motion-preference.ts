import { create } from 'zustand'

/**
 * Preferencia personal de animaciones (por navegador, como el tema y los sonidos).
 *  - system:  sigue «reducir movimiento» del sistema operativo (por defecto).
 *  - on:      anima siempre, aunque el sistema pida reducir movimiento.
 *  - reduce:  sin animaciones decorativas (contadores, transiciones, entradas).
 *
 * Se refleja en `<html data-motion="…">`: el CSS global (index.css) y el
 * `MotionConfig` de Framer Motion (app.tsx) leen el mismo valor.
 */
export type MotionPreference = 'system' | 'on' | 'reduce'

const STORAGE_KEY = 'uecg_motion'
const VALUES: MotionPreference[] = ['system', 'on', 'reduce']

const readPreference = (): MotionPreference => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as MotionPreference | null
    return saved && VALUES.includes(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

const applyToDocument = (pref: MotionPreference) => {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.motion = pref
}

interface MotionPreferenceState {
  preference: MotionPreference
  setPreference: (pref: MotionPreference) => void
}

export const useMotionPreference = create<MotionPreferenceState>((set) => ({
  preference: readPreference(),
  setPreference: (preference) => {
    try {
      localStorage.setItem(STORAGE_KEY, preference)
    } catch {
      // sin almacenamiento: la preferencia dura la sesión
    }
    applyToDocument(preference)
    set({ preference })
  },
}))

applyToDocument(useMotionPreference.getState().preference)

/** Valor para `<MotionConfig reducedMotion>` de Framer Motion. */
export const framerReducedMotion = (pref: MotionPreference): 'user' | 'never' | 'always' =>
  pref === 'on' ? 'never' : pref === 'reduce' ? 'always' : 'user'

/** ¿Hay que evitar animaciones ahora? Para código fuera de React (p. ej. View Transitions). */
export function shouldReduceMotion(): boolean {
  const pref = useMotionPreference.getState().preference
  if (pref === 'on') return false
  if (pref === 'reduce') return true
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
