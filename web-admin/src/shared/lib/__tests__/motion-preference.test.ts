import { beforeEach, describe, expect, it } from 'vitest'
import { framerReducedMotion, shouldReduceMotion, useMotionPreference } from '../motion-preference'

describe('preferencia de animaciones', () => {
  beforeEach(() => {
    localStorage.clear()
    useMotionPreference.getState().setPreference('system')
  })

  it('guarda la elección y la refleja en <html data-motion>', () => {
    useMotionPreference.getState().setPreference('reduce')
    expect(localStorage.getItem('uecg_motion')).toBe('reduce')
    expect(document.documentElement.dataset.motion).toBe('reduce')
    expect(shouldReduceMotion()).toBe(true)
  })

  it('«Activadas» anima aunque el sistema pida reducir movimiento', () => {
    useMotionPreference.getState().setPreference('on')
    expect(shouldReduceMotion()).toBe(false)
  })

  it('traduce la preferencia al MotionConfig de Framer Motion', () => {
    expect(framerReducedMotion('system')).toBe('user')
    expect(framerReducedMotion('on')).toBe('never')
    expect(framerReducedMotion('reduce')).toBe('always')
  })
})
