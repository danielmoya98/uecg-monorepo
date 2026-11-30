import { create } from 'zustand'

/**
 * Sonidos cortos de la interfaz, sintetizados con Web Audio (sin archivos de audio).
 * Cada tipo de aviso tiene su propio gesto sonoro:
 *  - success: dos notas ascendentes, brillantes y suaves.
 *  - error:   dos notas descendentes y graves.
 *  - warning: dos toques iguales de tono medio.
 *  - info:    una nota corta y discreta.
 */
export type UiSoundKind = 'success' | 'error' | 'warning' | 'info'

const STORAGE_KEY = 'uecg_ui_sounds'
/** Ventana en la que no se repite un sonido (varios avisos seguidos o el pitido de un escáner). */
export const SOUND_GAP_MS = 300

interface Note {
  freq: number
  at: number
  dur: number
  type?: OscillatorType
}

const VOLUME = 0.07

const PATTERNS: Record<UiSoundKind, Note[]> = {
  success: [
    { freq: 784, at: 0, dur: 0.09 }, // Sol 5
    { freq: 1175, at: 0.08, dur: 0.16 }, // Re 6
  ],
  error: [
    { freq: 392, at: 0, dur: 0.12, type: 'triangle' }, // Sol 4
    { freq: 262, at: 0.11, dur: 0.22, type: 'triangle' }, // Do 4
  ],
  warning: [
    { freq: 660, at: 0, dur: 0.08, type: 'triangle' },
    { freq: 660, at: 0.13, dur: 0.08, type: 'triangle' },
  ],
  info: [{ freq: 988, at: 0, dur: 0.1 }], // Si 5
}

const readEnabled = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

interface UiSoundsState {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}

/** Preferencia del usuario (por navegador): sonidos de avisos activados o no. */
export const useUiSounds = create<UiSoundsState>((set) => ({
  enabled: readEnabled(),
  setEnabled: (enabled) => {
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
    } catch {
      // sin almacenamiento: la preferencia dura la sesión
    }
    set({ enabled })
  },
}))

let ctx: AudioContext | null = null
let lastPlayed = 0

function audioContext(): AudioContext | null {
  if (ctx) return ctx
  const Ctor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  ctx = new Ctor()
  return ctx
}

/** Registra que acaba de sonar algo (p. ej. el pitido de un escáner) para no encimar otro sonido. */
export function markUiSoundPlayed(now = Date.now()) {
  lastPlayed = now
}

/**
 * Reproduce el sonido de un tipo de aviso, si el usuario los tiene activados.
 * `force` ignora la ventana anti-repetición (muestra al activar los sonidos).
 */
export function playUiSound(kind: UiSoundKind, opts: { force?: boolean; now?: number } = {}): boolean {
  const now = opts.now ?? Date.now()
  if (!useUiSounds.getState().enabled) return false
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false
  if (!opts.force && now - lastPlayed < SOUND_GAP_MS) return false
  lastPlayed = now
  try {
    const ac = audioContext()
    if (!ac) return false
    // Los navegadores suspenden el audio hasta que el usuario interactúa con la página.
    if (ac.state === 'suspended') void ac.resume()
    const t0 = ac.currentTime + 0.01
    for (const n of PATTERNS[kind]) {
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      osc.type = n.type ?? 'sine'
      osc.frequency.setValueAtTime(n.freq, t0 + n.at)
      // Envolvente corta (ataque y caída) para que suene como un "tic", no como un pitido.
      gain.gain.setValueAtTime(0.0001, t0 + n.at)
      gain.gain.exponentialRampToValueAtTime(VOLUME, t0 + n.at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur)
      osc.connect(gain).connect(ac.destination)
      osc.start(t0 + n.at)
      osc.stop(t0 + n.at + n.dur + 0.02)
    }
    return true
  } catch {
    return false
  }
}

type ToastFn = (...args: never[]) => unknown
type ToastApi = Record<UiSoundKind, ToastFn>

/**
 * Hace que `toast.success / error / warning / info` de sonner suenen según su tipo.
 * Se instala una sola vez al iniciar la app; `toast.loading` y `toast()` quedan en silencio.
 */
export function installToastSounds(toast: ToastApi) {
  const marked = toast as ToastApi & { __uecgSounds?: boolean }
  if (marked.__uecgSounds) return
  marked.__uecgSounds = true
  for (const kind of ['success', 'error', 'warning', 'info'] as const) {
    const original = toast[kind]
    toast[kind] = ((...args: never[]) => {
      playUiSound(kind)
      return original(...args)
    }) as ToastFn
  }
}
