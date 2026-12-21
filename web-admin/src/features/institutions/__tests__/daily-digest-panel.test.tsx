import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, expect, it, vi } from 'vitest'
import { DailyDigestService } from '../api/institutions.service'
import { DailyDigestPanel } from '../components/daily-digest-panel'

vi.mock('@/features/identity/providers/socket-provider', () => ({ useSocket: () => null }))
vi.mock('../api/institutions.service', () => ({ DailyDigestService: { get: vi.fn(), update: vi.fn() } }))
const service = vi.mocked(DailyDigestService)
const settings = { enabled: true, time: '14:30', preview: null, noClasses: 'Fin de semana' }
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DailyDigestPanel />
    </QueryClientProvider>,
  )

beforeEach(() => vi.clearAllMocks())

it('guarda la hora y el encendido al tocarlos', async () => {
  service.get.mockResolvedValue(settings)
  service.update.mockResolvedValue(settings)
  show()
  const time = await screen.findByLabelText('Hora del aviso', { selector: 'select' })
  expect(time).toHaveValue('14:30')
  expect(screen.getByText('Hoy no se envía: Fin de semana.')).toBeInTheDocument()
  fireEvent.change(time, { target: { value: '18:00' } })
  await waitFor(() => expect(service.update.mock.calls[0][0]).toEqual({ time: '18:00' }))
  await waitFor(() => expect(screen.getByRole('switch')).toBeEnabled())
  fireEvent.click(screen.getByRole('switch'))
  await waitFor(() => expect(service.update.mock.calls[1][0]).toEqual({ enabled: false }))
})

it('si no se puede cargar, lo dice y no deja tocarlo', async () => {
  service.get.mockRejectedValue(new Error('500'))
  show()
  expect(await screen.findByText(/No se pudo cargar el resumen diario/)).toBeInTheDocument()
  expect(screen.getByRole('switch')).toBeDisabled()
})
