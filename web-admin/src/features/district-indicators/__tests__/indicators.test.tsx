// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom'
import { DistrictIndicatorsService, type DistrictIndicators, type IndicatorCounts } from '../api/district-indicators.service'
import { DistrictIndicatorsPage } from '../components/district-indicators-page'
import { approvalRate, dropoutRate, indicatorSheet, indicatorsPdf, percent } from '../lib/indicators'

vi.mock('@/features/academic-years/hooks/use-working-year', () => ({ useWorkingYear: () => ({ data: { id: 'y' }, isLoading: false }) }))
vi.mock('../api/district-indicators.service', () => ({ DistrictIndicatorsService: { get: vi.fn() } }))

const counts = (over: Partial<IndicatorCounts> = {}): IndicatorCounts => ({
  enrolled: 0, transferred: 0, withdrawn: 0, dropped: 0, current: 0, approved: 0, failed: 0, pending: 0, ...over,
})
const data: DistrictIndicators = {
  year: 2026,
  closed: false,
  institution: { name: 'U.E. Prueba', rueCode: '80730145', district: 'Sucre 1' },
  director: 'Ana Villarroel',
  inReview: 1,
  grades: [
    { level: 'PRIMARIA', grade: 'PRIMERO', courses: 2, male: counts({ enrolled: 20, current: 20, pending: 20 }), female: counts({ enrolled: 10, current: 10, pending: 10 }) },
    {
      level: 'SECUNDARIA', grade: 'SEXTO', courses: 1,
      male: counts({ enrolled: 15, dropped: 1, transferred: 1, current: 13, approved: 11, failed: 2 }),
      female: counts({ enrolled: 15, current: 15, approved: 15 }),
    },
  ],
}

describe('Indicadores para la Distrital', () => {
  it('suma niveles y colegio, y calcula los porcentajes', () => {
    const sheet = indicatorSheet(data.grades)
    expect(sheet.map((r) => r[0])).toEqual(['Grado', 'Primero de Primaria', 'Total Primaria', 'Sexto de Secundaria', 'Total Secundaria', 'Total del colegio'])
    expect(sheet.every((r) => r.length === sheet[0].length)).toBe(true)
    // Cursos e inscritos: varones, mujeres y total.
    expect(sheet[5].slice(1, 5)).toEqual([3, 35, 25, 60])
    expect(sheet[4].slice(-3)).toEqual([0, 3.3, 92.9])
    expect(sheet[1].slice(-3)).toEqual([30, 0, null])
    // Primaria todavía no tiene dictamen: aprobados y reprobados quedan vacíos.
    expect(sheet[1].slice(17, 23)).toEqual(Array(6).fill(null))
    expect(percent(dropoutRate(counts()))).toBe('—')
    expect(approvalRate(counts({ approved: 1, failed: 2 }))).toBe(33.3)
  })

  it('muestra la matrícula y cambia por sexo sin inventar aprobados', async () => {
    vi.mocked(DistrictIndicatorsService.get).mockResolvedValue(data)
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DistrictIndicatorsPage />
      </QueryClientProvider>,
    )
    const cells = async (name: string) => within((await screen.findByRole('rowheader', { name })).closest('tr')!).getAllByRole('cell').map((c) => c.textContent)
    expect(await cells('Primero de Primaria')).toEqual(['30', '0', '0', '0', '30', '—', '—'])
    expect(await cells('Sexto de Secundaria')).toEqual(['30', '1', '0', '1 · 3,3 %', '28', '26 · 92,9 %', '2'])
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Mujeres' }))
    expect(await cells('Sexto de Secundaria')).toEqual(['15', '0', '0', '0', '15', '15 · 100 %', '0'])
    expect(screen.getByText(/30 estudiantes todavía no tienen el resultado/)).toBeInTheDocument()
    expect(screen.getByText('No incluye 1 inscripción en trámite.')).toBeInTheDocument()
  })

  it('genera el PDF', async () => {
    const { blob, fileName } = await indicatorsPdf(data)
    expect(fileName).toBe('Indicadores_Distrital_2026.pdf')
    expect(blob.size).toBeGreaterThan(1000)
  }, 20_000)
})
