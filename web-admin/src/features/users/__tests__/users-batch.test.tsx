import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BatchSelection } from '@/shared/hooks'
import { UsersService } from '../api/users.service'
import { UsersBatchBar } from '../components/users-batch-bar'
import { credentialsExporter } from '../lib/export-credentials-batch'
import type { DisplayUser } from '../components/users-grid'

const { toBlob } = vi.hoisted(() => ({ toBlob: vi.fn() }))
vi.mock('@react-pdf/renderer', async (original) => ({ ...(await original<object>()), pdf: () => ({ toBlob }) }))

const user = (id: string, status: DisplayUser['status'] = 'Activo'): DisplayUser => ({ id, name: id, email: `${id}@colegio.test`, role: 'DOCENTE', status })
const free = { assignments: [], advisorOf: [], activeSubstitutions: 0, isDirectorTitular: false }

function show(items: DisplayUser[]) {
  const deselect = vi.fn()
  const selection = { selectedItems: items, selectedCount: items.length, hiddenCount: 0, clearSelection: vi.fn(), deselect }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UsersBatchBar selection={selection as unknown as BatchSelection<DisplayUser>} canCloseSessions={false} />
    </QueryClientProvider>,
  )
  return { deselect }
}

beforeEach(() => vi.restoreAllMocks())

describe('acciones en lote de Usuarios', () => {
  it('no desactiva a quien tiene cursos a cargo: queda elegido', async () => {
    vi.spyOn(UsersService, 'getResponsibilities').mockImplementation(async (id) =>
      id === 'profe' ? { ...free, advisorOf: [{ id: 'c', classroom: '1A' }] } : free,
    )
    const remove = vi.spyOn(UsersService, 'delete').mockResolvedValue({} as never)
    const warning = vi.spyOn(toast, 'warning')
    const { deselect } = show([user('profe'), user('padre')])

    expect(screen.queryByRole('button', { name: 'Cerrar sesiones' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar' }))
    await waitFor(() => expect(deselect).toHaveBeenCalledWith(['padre']))
    expect(remove.mock.calls).toEqual([['padre']])
    expect(warning.mock.calls[0][1]?.description).toContain('cursos a cargo')
  })

  it('con activos e inactivos juntos, cada acción dice a cuántos afecta', () => {
    show([user('a'), user('b', 'Inactivo'), user('c', 'Inactivo')])
    expect(screen.getByRole('button', { name: 'Reactivar (2)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Desactivar (1)' })).toBeInTheDocument()
  })

  it('reintentar el PDF no vuelve a cambiar las contraseñas', async () => {
    const reset = vi.spyOn(UsersService, 'resetPassword').mockResolvedValue({ newPassword: 'temporal' } as never)
    toBlob.mockRejectedValueOnce(new Error('pdf')).mockResolvedValueOnce(new Blob(['x']))
    const run = credentialsExporter([user('a'), user('b')])
    await expect(run()).rejects.toThrow('pdf')
    expect((await run()).fileName).toMatch(/^Credenciales_2_cuentas_/)
    expect(reset).toHaveBeenCalledTimes(2)
  })
})
