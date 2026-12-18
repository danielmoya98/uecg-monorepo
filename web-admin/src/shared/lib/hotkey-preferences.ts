import { create } from 'zustand'

/**
 * Preferencias personales de teclado (por navegador, como el tema y los sonidos).
 * DECISIONES_UX §3.2: son dos interruptores separados.
 *  - showKeys: muestra las insignias de teclas en los botones. Ocultarlas NO apaga los atajos.
 *  - enabled:  activa los atajos. Escape (cerrar / limpiar) sigue funcionando siempre.
 */
const STORAGE_KEY = 'uecg_hotkeys'

interface Stored {
  showKeys: boolean
  enabled: boolean
}

const DEFAULTS: Stored = { showKeys: true, enabled: true }

const read = (): Stored => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULTS
    const parsed = JSON.parse(raw) as Partial<Stored>
    return {
      showKeys: typeof parsed.showKeys === 'boolean' ? parsed.showKeys : DEFAULTS.showKeys,
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULTS.enabled,
    }
  } catch {
    return DEFAULTS
  }
}

interface HotkeyPreferencesState extends Stored {
  setShowKeys: (v: boolean) => void
  setEnabled: (v: boolean) => void
}

export const useHotkeyPreferences = create<HotkeyPreferencesState>((set, get) => {
  const save = (next: Stored) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // sin almacenamiento: la preferencia dura la sesión
    }
    set(next)
  }
  return {
    ...read(),
    setShowKeys: (showKeys) => save({ showKeys, enabled: get().enabled }),
    setEnabled: (enabled) => save({ showKeys: get().showKeys, enabled }),
  }
})

/** Para listeners fuera de React (Ctrl+K, etc.): ¿están activos los atajos? */
export const hotkeysEnabled = () => useHotkeyPreferences.getState().enabled

/** Ventana de ayuda «Atajos de teclado»: se abre con «?» o desde el menú de preferencias. */
export const useShortcutsHelp = create<{ open: boolean; setOpen: (v: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))
