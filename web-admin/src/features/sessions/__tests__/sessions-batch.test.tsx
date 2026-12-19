import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogHost } from '@/shared/ui'
import { SessionsService } from '../api/sessions.service'
import SessionsPage from '../components/sessions-page'

const session = (id: string, isCurrent = false) => ({
  id, userId: `u-${id}`, isCurrent, deviceName: 'Chrome', deviceType: 'WEB', ipAddress: null,
  createdAt: '2026-05-11T12:00:00Z', lastActiveAt: '2026-05-11T12:00:00Z', expiresAt: '2026-06-11T12:00:00Z',
  user: { id: `u-${id}`, fullName: `Persona ${id}`, email: `${id}@colegio.test`, role: 'DOCENTE' },
})

beforeEach(() => vi.restoreAllMocks())

it('cierra varias sesiones tras confirmar y nunca la propia', async () => {
  vi.spyOn(SessionsService, 'list').mockResolvedValue({
    data: [session('mia', true), session('a'), session('b')], meta: { total: 3, page: 1, limit: 20, totalPages: 1 },
  } as never)
  const revoke = vi.spyOn(SessionsService, 'revoke').mockResolvedValue(undefined as never)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SessionsPage />
      <ConfirmDialogHost />
    </QueryClientProvider>,
  )
  await screen.findByText('Persona a')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
  const bar = screen.getByRole('region', { name: 'Acciones en lote' })
  fireEvent.click([...bar.querySelectorAll('button')].find((b) => b.textContent === 'Cerrar sesiones')!)
  await screen.findAllByText('¿Cerrar 2 sesiones de 2 personas?')
  expect(revoke).not.toHaveBeenCalled()
  const dialog = screen.getByRole('alertdialog')
  fireEvent.click([...dialog.querySelectorAll('button')].find((b) => b.textContent === 'Cerrar sesiones')!)
  await waitFor(() => expect(revoke.mock.calls.map(([id]) => id).sort()).toEqual(['a', 'b']))
})
