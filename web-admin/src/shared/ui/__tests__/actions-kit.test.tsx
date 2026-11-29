import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { Trash2 } from 'lucide-react'
import { ActionMenu, IconButton } from '@/shared/ui'

// Radix usa PointerEvent / pointer capture, que jsdom no implementa del todo.
const openWithKeyboard = (trigger: HTMLElement) => {
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'Enter' })
}

describe('IconButton', () => {
  it('usa la etiqueta como nombre accesible y es type="button"', () => {
    render(
      <IconButton label="Eliminar feriado" variant="danger">
        <Trash2 />
      </IconButton>,
    )
    const btn = screen.getByRole('button', { name: 'Eliminar feriado' })
    expect(btn).toHaveAttribute('type', 'button')
  })

  it('en carga queda desactivado y lo anuncia', () => {
    const onClick = vi.fn()
    render(
      <IconButton label="Guardar" loading onClick={onClick}>
        <Trash2 />
      </IconButton>,
    )
    const btn = screen.getByRole('button', { name: 'Guardar' })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
  })
})

describe('ActionMenu', () => {
  const setup = () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(
      <ActionMenu
        label="Acciones de Ana"
        title="Opciones"
        items={[
          { label: 'Editar', onSelect: onEdit },
          { label: 'Bloqueada', onSelect: vi.fn(), disabled: true },
          { label: 'Eliminar', tone: 'danger', separatorBefore: true, onSelect: onDelete },
        ]}
      />,
    )
    return { onEdit, onDelete, trigger: screen.getByRole('button', { name: 'Acciones de Ana' }) }
  }

  it('abre con teclado y muestra las opciones como menuitem', async () => {
    const { trigger } = setup()
    openWithKeyboard(trigger)
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    expect(screen.getAllByRole('menuitem')).toHaveLength(3)
    expect(screen.getByRole('menuitem', { name: 'Bloqueada' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('elegir una opción ejecuta su acción y cierra el menú', async () => {
    const { trigger, onDelete } = setup()
    openWithKeyboard(trigger)
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Eliminar' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  })
})
