import { describe, expect, it } from 'vitest'
import { matchesWhen } from '../lib/citation-dates'

describe('matchesWhen', () => {
  const now = new Date(2026, 4, 11, 22, 0)
  const at = (day: number, hour = 9) => new Date(2026, 4, day, hour).toISOString()

  it('«hoy» cuenta el día local completo', () => {
    expect(matchesWhen(at(11, 23), 'TODAY', now)).toBe(true)
    expect(matchesWhen(at(11, 0), 'TODAY', now)).toBe(true)
    expect(matchesWhen(at(12), 'TODAY', now)).toBe(false)
  })

  it('«próximos 7 días» incluye hoy y no lo ya pasado', () => {
    expect(matchesWhen(at(17), 'WEEK', now)).toBe(true)
    expect(matchesWhen(at(18), 'WEEK', now)).toBe(false)
    expect(matchesWhen(at(10), 'WEEK', now)).toBe(false)
    expect(matchesWhen('sin fecha', 'ALL', now)).toBe(true)
  })
})
