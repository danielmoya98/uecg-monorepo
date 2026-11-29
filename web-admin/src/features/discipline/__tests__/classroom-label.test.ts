import { describe, it, expect } from 'vitest'
import { classroomLabel } from '../lib/classroom-label'

describe('classroomLabel', () => {
  it('muestra grado legible, paralelo y nivel', () => {
    expect(classroomLabel({ grade: 'TERCERO', section: 'A', level: 'SECUNDARIA' })).toBe('Tercero "A" Secundaria')
  })

  it('sin curso devuelve «Sin curso»', () => {
    expect(classroomLabel(null)).toBe('Sin curso')
    expect(classroomLabel(undefined)).toBe('Sin curso')
  })

  it('conserva grados que no están en el catálogo', () => {
    expect(classroomLabel({ grade: 'KINDER', section: 'B' })).toBe('KINDER "B"')
  })
})
