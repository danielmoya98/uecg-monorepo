import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { SkeletonList, SkeletonTableRows, SkeletonGrid, SkeletonDetail } from '@/shared/ui/skeleton'

describe('esqueletos de carga (paso 11)', () => {
  it('la lista anuncia qué se carga y dibuja una tarjeta por fila', () => {
    const { container } = render(<SkeletonList rows={3} avatar label="Cargando feriados" />)
    expect(screen.getByRole('status', { name: 'Cargando feriados' })).toBeInTheDocument()
    expect(container.querySelectorAll('.border.p-3')).toHaveLength(3)
  })

  it('las filas de tabla respetan las columnas reales', () => {
    const { container } = render(
      <table>
        <tbody>
          <SkeletonTableRows rows={4} columns={5} />
        </tbody>
      </table>,
    )
    expect(container.querySelectorAll('tr')).toHaveLength(4)
    expect(container.querySelectorAll('tr:first-child td')).toHaveLength(5)
    expect(screen.getByRole('status')).toHaveTextContent('Cargando…')
  })

  it('la grilla dibuja encabezado y filas de notas', () => {
    const { container } = render(<SkeletonGrid rows={6} cols={4} />)
    expect(screen.getByRole('status', { name: 'Cargando la grilla' })).toBeInTheDocument()
    // 1 encabezado + 6 filas
    expect(container.querySelectorAll('[role=status] > div')).toHaveLength(7)
  })

  it('la ficha de detalle tiene cabecera y secciones', () => {
    render(<SkeletonDetail sections={3} label="Cargando expediente" />)
    expect(screen.getByRole('status', { name: 'Cargando expediente' }).children).toHaveLength(4)
  })

})
