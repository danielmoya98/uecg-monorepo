import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { EventReminderService } from '../api/institutions.service'
import { EventReminderPanel } from '../components/event-reminder-panel'

vi.mock('@/features/identity/providers/socket-provider', () => ({ useSocket: () => null }))
vi.mock('../api/institutions.service', () => ({ EventReminderService: { get: vi.fn(), update: vi.fn() } }))
const service = vi.mocked(EventReminderService)

it('muestra el aviso de hoy y guarda la hora al tocarla', async () => {
  const settings = { enabled: true, time: '18:00', preview: { title: 'Mañana no hay clases', message: 'Corpus Christi' } }
  service.get.mockResolvedValue(settings)
  service.update.mockResolvedValue(settings)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EventReminderPanel />
    </QueryClientProvider>,
  )
  const time = await screen.findByLabelText('Hora del recordatorio', { selector: 'select' })
  expect(screen.getByText('Mañana no hay clases')).toBeInTheDocument()
  fireEvent.change(time, { target: { value: '20:30' } })
  await waitFor(() => expect(service.update.mock.calls[0][0]).toEqual({ time: '20:30' }))
})
