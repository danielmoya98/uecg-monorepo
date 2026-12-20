import { describe, expect, it } from 'vitest'
import { nextSort, sortRows } from '../table-sort'

describe('orden de tablas', () => {
  it('al tocar la columna: ascendente → descendente → habitual; otra columna empieza de nuevo', () => {
    expect(nextSort('', 'name')).toBe('name')
    expect(nextSort('name', 'name')).toBe('-name')
    expect(nextSort('-name', 'name')).toBe('')
    expect(nextSort('-name', 'date')).toBe('date')
  })

  const rows = [
    { name: 'Zárate', n: 10 },
    { name: 'ácaro', n: 2 },
    { name: '', n: null },
    { name: 'Ñandú', n: 9 },
    { name: 'Nina', n: 2 },
  ]
  const columns = { name: (r: (typeof rows)[0]) => r.name, n: (r: (typeof rows)[0]) => r.n }
  const names = (sort: string) => sortRows(rows, sort, columns).map((r) => r.name)

  it('ordena como en español, con los vacíos siempre al final', () => {
    expect(names('name')).toEqual(['ácaro', 'Nina', 'Ñandú', 'Zárate', ''])
    expect(names('-name')).toEqual(['Zárate', 'Ñandú', 'Nina', 'ácaro', ''])
  })

  it('compara números como números y conserva el orden en los empates', () => {
    expect(names('n')).toEqual(['ácaro', 'Nina', 'Ñandú', 'Zárate', ''])
    expect(names('-n')).toEqual(['Zárate', 'Ñandú', 'ácaro', 'Nina', ''])
  })

  it('sin orden o con una columna desconocida deja la lista igual', () => {
    expect(sortRows(rows, '', columns)).toBe(rows)
    expect(sortRows(rows, '-constructor', columns)).toBe(rows)
  })
})
