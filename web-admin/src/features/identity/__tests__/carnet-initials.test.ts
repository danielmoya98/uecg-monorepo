import { describe, it, expect } from 'vitest'
import { carnetInitials } from '../lib/carnet-initials'

describe('Iniciales del carnet', () => {
  it('primera letra del nombre y del apellido paterno', () => {
    expect(carnetInitials({ names: 'Lucía Fernanda', lastNamePaterno: 'Quispe' })).toBe('LQ')
  })
  it('sin apellido paterno usa el materno', () => {
    expect(carnetInitials({ names: 'Ana', lastNamePaterno: '', lastNameMaterno: 'Rojas' })).toBe('AR')
  })
  it('respeta tildes y espacios sobrantes', () => {
    expect(carnetInitials({ names: '  álvaro', lastNamePaterno: ' Ñuflo' })).toBe('ÁÑ')
  })
  it('sin datos no deja el avatar vacío', () => {
    expect(carnetInitials({ names: '' })).toBe('?')
  })
})
