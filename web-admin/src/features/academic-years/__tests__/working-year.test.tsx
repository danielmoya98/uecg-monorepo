import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const years = [
  { id: 'y26', year: 2026, name: 'Gestión 2026', status: 'CLOSED', startDate: '2026-02-02', endDate: '2026-12-11' },
  { id: 'y27', year: 2027, name: 'Gestión 2027', status: 'ACTIVE', startDate: '2099-02-01', endDate: '2099-12-11' },
]
vi.mock('../api/academic-years.service', () => ({
  AcademicYearsService: {
    getAll: vi.fn(async () => ({ data: years })),
    getById: vi.fn(async (id: string) => ({ ...years.find((y) => y.id === id), trimesters: [] })),
  },
}))

import { useAppStore } from '@/shared/store/use-app-store'
import { useWorkingYear } from '../hooks/use-working-year'
import { WorkingYearBanner } from '../components/working-year-banner'

function Probe() {
  const w = useWorkingYear()
  return <p data-testid="probe">{w.data ? `${w.data.year}:${w.isClosed ? 'cerrada' : 'abierta'}` : '…'}</p>
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <WorkingYearBanner />
      <Probe />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useAppStore.setState({ selectedYear: null, selectedYearId: null })
})

describe('gestión de trabajo', () => {
  it('sin elegir nada usa la activa y, si aún no empezó, ofrece ver la anterior', async () => {
    setup()
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('2027:abierta'))
    expect(await screen.findByText(/las notas y cursos de 2026 se consultan/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ver 2026' }))
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('2026:cerrada'))
  })

  it('una gestión cerrada se anuncia como solo consulta y se puede volver a la activa', async () => {
    useAppStore.setState({ selectedYear: '2026', selectedYearId: 'y26' })
    setup()
    expect(await screen.findByText(/gestión 2026 \(cerrada\): solo consulta/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Volver a 2027' }))
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('2027:abierta'))
  })

  it('una gestión elegida que ya no existe cae en la activa', async () => {
    useAppStore.setState({ selectedYear: '2020', selectedYearId: 'borrada' })
    setup()
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('2027:abierta'))
  })
})
