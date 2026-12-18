import { describe, it, expect } from 'vitest'
import { findNavMatch } from '@/shared/constants/navigation'

describe('migas de pan desde el menú', () => {
  it('una subpantalla toma la entrada de su pantalla padre', () => {
    const match = findNavMatch('/students/import', ['read:all:Student'])
    expect(match?.item.name).toBe('Población Escolar')
    expect(match?.category.title).toBe('Secretaría & Alumnos')
  })

  it('una ruta en dos categorías elige la que ve el rol', () => {
    expect(findNavMatch('/attendance', ['create:own:Attendance'])?.item.name).toBe('Tomar Asistencia')
    expect(findNavMatch('/attendance', ['create:own:Attendance', 'read:all:Attendance'])?.item.name).toBe(
      'Control de Asistencia',
    )
  })

  it('una ruta fuera del menú no tiene entrada', () => {
    expect(findNavMatch('/profile', [])).toBeUndefined()
  })
})
