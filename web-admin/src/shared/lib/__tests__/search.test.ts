import { describe, expect, it } from 'vitest'
import { matchesWords } from '../search'

describe('matchesWords', () => {
  const name = 'Mamani Arias Valentina'
  it('encuentra varias palabras en cualquier orden', () => {
    expect(matchesWords(name, 'MAMANI ARIAS')).toBe(true)
    expect(matchesWords(name, 'valentina mamani')).toBe(true)
    expect(matchesWords(name, 'Arias  Valentina ')).toBe(true)
  })
  it('ignora tildes y mayúsculas', () => {
    expect(matchesWords('Ríos Cecilia', 'rios CECILIA')).toBe(true)
  })
  it('exige todas las palabras', () => {
    expect(matchesWords(name, 'Mamani Rios')).toBe(false)
  })
  it('sin texto coincide todo', () => {
    expect(matchesWords(name, '   ')).toBe(true)
  })
})
