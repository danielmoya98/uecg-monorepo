import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import '@testing-library/jest-dom'
import { Edit, Copy, Trash2 } from 'lucide-react'
import { RowActions } from '@/shared/ui/row-actions'
import { orderMenuItems } from '@/shared/ui/action-menu-order'
import { nextBlockFrom } from '@/features/class-periods/lib/next-block'

const noop = () => {}

describe('menús ⋮ de fila (paso 12)', () => {
  it('la destructiva va al final y separada, aunque llegue primero', () => {
    const out = orderMenuItems([
      { label: 'Eliminar', tone: 'danger', onSelect: noop },
      { label: 'Duplicar', onSelect: noop },
      { label: 'Notificar', onSelect: noop },
    ])
    expect(out.map((i) => i.label)).toEqual(['Duplicar', 'Notificar', 'Eliminar'])
    expect(out[2].separatorBefore).toBe(true)
  })

  it('la acción frecuente queda visible y el resto en ⋮', () => {
    const onEdit = vi.fn()
    const onDuplicate = vi.fn()
    render(
      <RowActions
        name="Matemática"
        primary={[{ label: 'Editar', icon: <Edit />, onSelect: onEdit }]}
        more={[
          { label: 'Eliminar', icon: <Trash2 />, tone: 'danger', onSelect: noop },
          { label: 'Duplicar', icon: <Copy />, onSelect: onDuplicate },
        ]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Editar: Matemática' }))
    expect(onEdit).toHaveBeenCalled()

    fireEvent.keyDown(screen.getByRole('button', { name: 'Más acciones: Matemática' }), { key: 'Enter' })
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem')
    expect(items.map((i) => i.textContent)).toEqual(['Duplicar', 'Eliminar'])
    fireEvent.click(items[0])
    expect(onDuplicate).toHaveBeenCalled()
  })

  it('sin acciones permitidas para el rol no dibuja nada', () => {
    const { container } = render(<RowActions name="Fila" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('duplicar un período arma el bloque siguiente con la misma duración', () => {
    expect(nextBlockFrom({ name: '1RA HORA', startTime: '07:30', endTime: '08:15', isBreak: false })).toEqual({
      name: '1RA HORA (copia)',
      startTime: '08:15',
      endTime: '09:00',
      isBreak: false,
    })
  })
})
