import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ListEmptyState, SwissEmptyState } from '@/shared/ui'

describe('estados vacíos', () => {
  it('sin resultados: ofrece limpiar filtros', () => {
    const clear = vi.fn()
    render(<ListEmptyState entity="estudiantes" filtered onClearFilters={clear} createAction={{ label: 'Crear', onClick: vi.fn() }} />)
    expect(screen.getByRole('status')).toHaveAttribute('data-empty-variant', 'no-results')
    expect(screen.queryByRole('button', { name: 'Crear' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Limpiar filtros/ }))
    expect(clear).toHaveBeenCalled()
  })

  it('sin datos: ofrece crear el primero', () => {
    const create = vi.fn()
    render(<ListEmptyState entity="materias" filtered={false} createAction={{ label: 'Crear materia', onClick: create }} />)
    expect(screen.getByRole('status')).toHaveAttribute('data-empty-variant', 'no-data')
    expect(screen.getByText('Todavía no hay materias')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Crear materia' }))
    expect(create).toHaveBeenCalled()
  })

  it('sin permiso: dice a quién pedirlo', () => {
    render(<SwissEmptyState variant="no-permission" />)
    expect(screen.getByText(/pide el permiso a Dirección/)).toBeInTheDocument()
  })
})
