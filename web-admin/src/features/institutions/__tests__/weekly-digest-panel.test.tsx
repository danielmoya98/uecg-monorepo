import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { WeeklyDigestService } from '../api/institutions.service'
import { WeeklyDigestPanel } from '../components/weekly-digest-panel'

vi.mock('@/features/identity/providers/socket-provider', () => ({ useSocket: () => null }))
vi.mock('../api/institutions.service', () => ({ WeeklyDigestService: { get: vi.fn(), update: vi.fn() } }))
const service = vi.mocked(WeeklyDigestService)

it('guarda el día y la hora al tocarlos, y dice a cuántos llega', async () => {
  const settings = { enabled: true, weekday: 5, time: '18:00', recipients: 240, optedOut: 1 }
  service.get.mockResolvedValue(settings)
  service.update.mockResolvedValue(settings)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WeeklyDigestPanel />
    </QueryClientProvider>,
  )
  const day = await screen.findByLabelText('Día del aviso', { selector: 'select' })
  expect(day).toHaveValue('5')
  expect(screen.getByText(/Llega a 240 tutores con cuenta en la app; 1 tutor lo apagó\./)).toBeInTheDocument()
  fireEvent.change(day, { target: { value: '0' } })
  await waitFor(() => expect(service.update.mock.calls[0][0]).toEqual({ weekday: 0 }))
  const time = screen.getByLabelText('Hora del aviso semanal', { selector: 'select' })
  await waitFor(() => expect(time).toBeEnabled())
  fireEvent.change(time, { target: { value: '19:30' } })
  await waitFor(() => expect(service.update.mock.calls[1][0]).toEqual({ time: '19:30' }))
})
