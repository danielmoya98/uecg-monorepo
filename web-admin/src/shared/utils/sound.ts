import { logger } from '@/shared/utils/logger'
let lastPlayedTime = 0

/**
 * Genera un sonido de notificación sutil y armónico (Chime de dos tonos: D5 -> A5)
 * utilizando Web Audio API nativo para garantizar compatibilidad sin archivos externos.
 * Cuenta con un throttle de 800ms para evitar superposición si llegan múltiples eventos juntos.
 */
export function playNotificationSound() {
  const nowMs = Date.now()
  if (nowMs - lastPlayedTime < 800) {
    return
  }
  lastPlayedTime = nowMs

  try {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const ctx = new AudioContextClass()
    if (ctx.state === 'suspended') {
      ctx.resume()
    }

    const now = ctx.currentTime

    // Tono 1: D5 (587.33 Hz)
    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(587.33, now)
    gain1.gain.setValueAtTime(0.12, now)
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35)
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.start(now)
    osc1.stop(now + 0.35)

    // Tono 2: A5 (880 Hz) - Más brillante y armónico
    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(880, now + 0.12)
    gain2.gain.setValueAtTime(0.18, now + 0.12)
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(now + 0.12)
    osc2.stop(now + 0.55)
  } catch (err) {
    logger.debug('Aviso: Reproducción de sonido no permitida por política del navegador:', err)
  }
}
