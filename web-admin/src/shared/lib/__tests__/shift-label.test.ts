import { describe, expect, it } from 'vitest'
import { shiftLabel } from '../shift-label'

describe('shiftLabel', () => {
  it('traduce los turnos guardados sin ñ', () => {
    expect(shiftLabel('MANANA')).toBe('Mañana')
    expect(shiftLabel('TARDE')).toBe('Tarde')
    expect(shiftLabel('NOCHE')).toBe('Noche')
  })

  it('tolera vacíos y valores desconocidos', () => {
    expect(shiftLabel(undefined)).toBe('')
    expect(shiftLabel(null)).toBe('')
    expect(shiftLabel('OTRO')).toBe('OTRO')
  })
})
