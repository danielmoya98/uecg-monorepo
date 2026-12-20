import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { SidebarFooter } from '../sidebar-footer'

vi.mock('@/features/academic-years/api/academic-years.service', () => ({ AcademicYearsService: { getCurrent: vi.fn() } }))
const getCurrent = vi.mocked(AcademicYearsService.getCurrent)
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SidebarFooter role="Secretaría" isExpanded />
    </QueryClientProvider>,
  )

describe('pie del menú lateral', () => {
  beforeEach(() => getCurrent.mockReset())

  it('muestra la gestión y el rol', async () => {
    getCurrent.mockResolvedValue({ year: 2026, trimesters: [] } as never)
    show()
    expect(await screen.findByText('2026 · fuera de trimestre')).toBeInTheDocument()
    expect(screen.getByText('Secretaría')).toBeInTheDocument()
  })

  it('no confunde «no hay gestión activa» con un corte de red', async () => {
    getCurrent.mockRejectedValueOnce({ response: { status: 404 } })
    const { unmount } = show()
    expect(await screen.findByText('Sin gestión activa')).toBeInTheDocument()
    unmount()
    getCurrent.mockRejectedValueOnce(new Error('red'))
    show()
    expect(await screen.findByText('Gestión no disponible')).toBeInTheDocument()
  })
})
