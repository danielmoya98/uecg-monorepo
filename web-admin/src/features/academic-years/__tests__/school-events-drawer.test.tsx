import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SchoolEventsService } from '../api/school-events.service'
import SchoolEventsDrawer from '../components/school-events-drawer'

vi.mock('../api/school-events.service', () => ({ SchoolEventsService: { list: vi.fn(), create: vi.fn(), remove: vi.fn() } }))
const service = vi.mocked(SchoolEventsService)

it('anota un evento sin hora para docentes y elimina otro', async () => {
  const saved = { id: 'e1', academicYearId: 'y', name: 'Kermés', date: '2027-08-20T00:00:00.000Z', time: '09:00', audience: 'ALL' as const }
  service.list.mockResolvedValue([saved])
  service.create.mockResolvedValue(saved)
  service.remove.mockResolvedValue()
  const year = { id: 'y', year: 2027, startDate: '2027-02-01', endDate: '2027-12-03' } as never
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SchoolEventsDrawer onClose={() => {}} academicYear={year} />
    </QueryClientProvider>,
  )
  expect(await screen.findByText(/09:00 · Todo el colegio/)).toBeInTheDocument()
  const submit = screen.getByRole('button', { name: 'Anotar evento' })
  expect(submit).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Evento'), { target: { value: ' Reunión ' } })
  fireEvent.change(document.getElementById('event-date')!, { target: { value: '2027-05-12' } })
  fireEvent.change(screen.getByLabelText('A quién se avisa', { selector: 'select' }), { target: { value: 'TEACHERS' } })
  fireEvent.click(submit)
  await waitFor(() =>
    expect(service.create.mock.calls[0][0]).toEqual({
      academicYearId: 'y',
      name: 'Reunión',
      date: '2027-05-12',
      time: undefined,
      audience: 'TEACHERS',
    }),
  )
  await waitFor(() => expect(screen.getByLabelText('Evento')).toHaveValue(''))
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar Kermés' }))
  await waitFor(() => expect(service.remove).toHaveBeenCalledWith('e1'))
})
