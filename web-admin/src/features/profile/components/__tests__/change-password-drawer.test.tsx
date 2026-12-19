import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ChangePasswordDrawer from '../change-password-drawer'

const type = (label: RegExp | string, value: string) => {
  const input = screen.getByLabelText(label)
  fireEvent.change(input, { target: { value } })
  return input
}

describe('ChangePasswordDrawer · validación en línea', () => {
  it('avisa al salir del campo, confirma la coincidencia y la revisa si cambia la clave', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ChangePasswordDrawer isOpen onClose={vi.fn()} />
      </QueryClientProvider>,
    )
    const next = type('Nueva Contraseña', 'abc')
    expect(screen.queryByText(/al menos 6 caracteres/)).toBeNull()
    fireEvent.blur(next)
    expect(await screen.findByText(/al menos 6 caracteres/)).toBeInTheDocument()

    type('Nueva Contraseña', 'Clave-Nueva1')
    await waitFor(() => expect(screen.queryByText(/al menos 6 caracteres/)).toBeNull())
    expect(screen.getByText('Excelente')).toBeInTheDocument()

    fireEvent.blur(type('Confirmar Nueva Contraseña', 'Clave-Nueva1'))
    expect(await screen.findByText('Las contraseñas coinciden')).toBeInTheDocument()

    type('Nueva Contraseña', 'Clave-Nueva2')
    expect(await screen.findByText(/no coinciden/)).toBeInTheDocument()
  })
})
