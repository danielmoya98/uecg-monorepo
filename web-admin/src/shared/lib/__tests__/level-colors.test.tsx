import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { levelClasses, toLevel } from '@/shared/lib/level-colors'
import { LevelBadge } from '@/shared/ui/level-badge'

describe('colores por nivel', () => {
  it('reconoce el nivel en el código o al inicio del curso', () => {
    expect(toLevel('PRIMARIA')).toBe('PRIMARIA')
    expect(toLevel('Secundaria - Segundo "A"')).toBe('SECUNDARIA')
    expect(toLevel('inicial')).toBe('INICIAL')
    expect(toLevel('Sin curso')).toBeUndefined()
  })

  it('cada nivel usa su token y un curso desconocido queda neutro', () => {
    expect(levelClasses('INICIAL', 'solid')).toContain('bg-uecg-level-inicial')
    expect(levelClasses('PRIMARIA')).toContain('bg-uecg-level-primaria-soft')
    expect(levelClasses('Secundaria - Quinto', 'dot')).toBe('bg-uecg-level-secundaria')
    expect(levelClasses(undefined)).toContain('bg-uecg-surface')
  })

  it('el chip siempre lleva el nombre del nivel', () => {
    render(<LevelBadge level="PRIMARIA" />)
    expect(screen.getByText('Primaria')).toHaveAttribute('data-level', 'PRIMARIA')
  })
})
