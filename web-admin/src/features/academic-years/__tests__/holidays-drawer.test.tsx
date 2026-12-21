import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HolidaysService } from '../api/holidays.service'
import HolidaysDrawer from '../components/holidays-drawer'

vi.mock('../api/holidays.service', () => ({
  HolidaysService: { getByAcademicYear: vi.fn(), create: vi.fn(), remove: vi.fn() },
}))
const service = vi.mocked(HolidaysService)

describe('Feriados de una gestión', () => {
  beforeEach(() => vi.clearAllMocks())

  it('uno repetido de otra gestión se deja de repetir, no se elimina', async () => {
    service.getByAcademicYear.mockResolvedValue([
      { id: 'h1', name: 'Trabajo', date: '2027-05-01T00:00:00.000Z', academicYearId: 'y2026', isRecurring: true },
      { id: 'h2', name: 'Carnaval', date: '2027-02-08T00:00:00.000Z', academicYearId: 'y2027', isRecurring: false },
    ])
    service.remove.mockResolvedValue()
    const year = { id: 'y2027', year: 2027, startDate: '2027-02-01', endDate: '2027-12-03' } as never
    render(
      <QueryClientProvider client={new QueryClient()}>
        <HolidaysDrawer isOpen onClose={() => {}} academicYear={year} />
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Dejar de repetir Trabajo' }))
    await waitFor(() => expect(service.remove).toHaveBeenCalledWith('h1', 'y2027'))
    expect(screen.getByRole('button', { name: 'Eliminar Carnaval' })).toBeInTheDocument()
  })
})
