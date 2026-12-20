import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MonthGrid, WeekNav } from '../period-pickers'

describe('selectores de período', () => {
  it('cambia de semana y se detiene en los topes', () => {
    const onChange = vi.fn()
    const { rerender } = render(<WeekNav value="2026-12-07" onChange={onChange} min="2026-12-09" max="2026-12-20" />)
    expect(screen.getByText(/Semana del 7 al 11 de diciembre de 2026/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }))
    expect(onChange).toHaveBeenCalledWith('2026-12-14')

    rerender(<WeekNav value="2026-12-14" onChange={onChange} max="2026-12-20" />)
    expect(screen.getByRole('button', { name: 'Semana siguiente' })).toBeDisabled()
  })

  it('muestra los meses de la gestión y bloquea los futuros', () => {
    const onChange = vi.fn()
    render(<MonthGrid value="2026-03" onChange={onChange} from="2026-02-02" to="2026-12-02" max="2026-04-01" />)
    expect(screen.getAllByRole('button')).toHaveLength(11)
    expect(screen.getByRole('button', { name: 'Marzo de 2026' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Mayo de 2026' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Abril de 2026' }))
    expect(onChange).toHaveBeenCalledWith('2026-04')
  })
})
