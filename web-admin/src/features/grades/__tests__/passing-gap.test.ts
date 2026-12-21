import { describe, expect, it } from 'vitest'
import { passingGap } from '../utils/passing-gap'

const others = (a: number | null, b: number | null) => [
  { order: 1, finalScore: a },
  { order: 2, finalScore: b },
]
const year = (final: number | null, a: number | null, b: number | null) => passingGap(final, others(a, b)).year?.text

describe('Cuánto le falta para aprobar', () => {
  it('en el trimestre, hasta 51', () => {
    expect(passingGap(39).trimester).toEqual({ text: 'Faltan 12', ok: false })
    expect(passingGap(50).trimester?.text).toBe('Falta 1')
    expect(passingGap(51).trimester?.ok).toBe(true)
    expect(passingGap(null).trimester).toBeNull()
  })

  it('en el último trimestre, con el mismo redondeo que el cierre', () => {
    for (const [a, b] of [[51, 51], [40, 60], [100, 20], [70, 45]]) {
      for (let final = 0; final <= 100; final++) {
        const approved = Math.round((a + b + final) / 3) >= 51
        const text = year(final, a, b)
        if (approved) expect(text).toBe('Año aprobado')
        else {
          const points = Number(/\d+$/.exec(text!)![0])
          expect(Math.round((a + b + final + points) / 3)).toBe(51)
          expect(Math.round((a + b + final + points - 1) / 3)).toBe(50)
        }
      }
    }
    expect(year(null, 40, 50)).toBe('Año: necesita 62')
    expect(year(80, 20, 30)).toBe('Año: ya no alcanza')
  })

  it('antes del último, dice qué nota necesita en el que falta', () => {
    expect(year(45, 40, null)).toBe('2.º trim.: necesita 67')
    expect(year(90, 70, null)).toBe('Año asegurado')
    expect(year(null, 90, 70)).toBe('Año asegurado')
    expect(year(10, 20, null)).toBe('Año: así no alcanza')
    expect(year(45, null, null)).toBeUndefined()
    expect(year(null, 40, null)).toBeUndefined()
    expect(passingGap(45).year).toBeNull()
  })
})
