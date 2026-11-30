import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SOUND_GAP_MS, installToastSounds, markUiSoundPlayed, playUiSound, useUiSounds } from '../ui-sounds'

const started: number[] = []

class FakeAudioContext {
  state = 'running'
  currentTime = 0
  destination = {}
  resume = vi.fn()
  createOscillator() {
    const osc = {
      type: 'sine',
      frequency: { setValueAtTime: (f: number) => started.push(f) },
      connect: (n: unknown) => n,
      start: vi.fn(),
      stop: vi.fn(),
    }
    return osc
  }
  createGain() {
    return {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: (n: unknown) => n,
    }
  }
}

let clock = 1_000_000
const later = () => (clock += SOUND_GAP_MS * 2)

beforeEach(() => {
  started.length = 0
  ;(window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext
  useUiSounds.getState().setEnabled(true)
})

describe('playUiSound', () => {
  it('cada tipo suena distinto', () => {
    const notes = (['success', 'error', 'warning', 'info'] as const).map((k) => {
      started.length = 0
      playUiSound(k, { now: later() })
      return started.join(',')
    })
    expect(new Set(notes).size).toBe(4)
    // éxito sube, error baja
    expect(notes[0]).toBe('784,1175')
    expect(notes[1]).toBe('392,262')
  })

  it('no encima sonidos seguidos ni suena tras el pitido de un escáner', () => {
    const t = later()
    expect(playUiSound('success', { now: t })).toBe(true)
    expect(playUiSound('error', { now: t + 50 })).toBe(false)
    markUiSoundPlayed(t + SOUND_GAP_MS * 2)
    expect(playUiSound('error', { now: t + SOUND_GAP_MS * 2 + 10 })).toBe(false)
    clock = t + SOUND_GAP_MS * 2
  })

  it('respeta la preferencia de silencio y la recuerda', () => {
    useUiSounds.getState().setEnabled(false)
    expect(playUiSound('success', { now: later() })).toBe(false)
    expect(localStorage.getItem('uecg_ui_sounds')).toBe('off')
  })

  it('la muestra forzada ignora la ventana anti-repetición', () => {
    const t = later()
    playUiSound('info', { now: t })
    expect(playUiSound('success', { now: t + 10, force: true })).toBe(true)
  })
})

describe('installToastSounds', () => {
  it('cada toast suena según su tipo y sigue devolviendo su id', () => {
    const toast = {
      success: vi.fn<(...args: unknown[]) => number>(() => 1),
      error: vi.fn<(...args: unknown[]) => number>(() => 2),
      warning: vi.fn<(...args: unknown[]) => number>(() => 3),
      info: vi.fn<(...args: unknown[]) => number>(() => 4),
    }
    installToastSounds(toast)
    installToastSounds(toast) // idempotente: no suena dos veces
    vi.spyOn(Date, 'now').mockReturnValue(later())
    started.length = 0
    expect(toast.error('Falló' as never)).toBe(2)
    expect(started.join(',')).toBe('392,262')
    vi.restoreAllMocks()
  })
})
