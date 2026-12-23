import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GradeComparisonService } from '../api/grade-comparison.service'
import { GradeComparisonPage } from '../components/grade-comparison-page'
import type { ComparedCourse, ScoreStats } from '../types/grade-comparison.types'

let search: Record<string, string> = {}
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useSearch: () => search,
  useNavigate: () => vi.fn(),
}))
vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('@/features/academic-years/hooks/use-working-year', () => ({ useWorkingYear: () => ({ data: { id: 'y' }, isLoading: false }) }))
vi.mock('../api/grade-comparison.service', () => ({ GradeComparisonService: { compare: vi.fn() } }))
const service = vi.mocked(GradeComparisonService)

const stats = (average: number, failing: number, count = 30): ScoreStats => ({
  count, average, failing, min: 34, max: 92, middle: [55, 71], bands: [failing, 15, 10, count - failing - 25],
})
const course = (section: string, math: ScoreStats | null, art: ScoreStats | null): ComparedCourse => ({
  id: section, level: 'SECUNDARIA', grade: 'PRIMERO', section, shift: 'MANANA', students: 30,
  totals: { '1': math && { average: math.average, graded: 30, failing: 4 }, '2': null, year: null },
  subjects: [
    { assignmentId: `m${section}`, subjectId: 'mat', subject: 'Matemática', teacher: `Docente ${section}`, stats: { '1': math, '2': null, year: null } },
    { assignmentId: `a${section}`, subjectId: 'art', subject: 'Artes', teacher: 'Docente Artes', stats: { '1': art, '2': null, year: null } },
  ],
})
const response = (courses: ComparedCourse[]) => ({
  year: 2026, passingScore: 51, trimesters: [{ name: 'PRIMER_TRIMESTRE', order: 1 }, { name: 'SEGUNDO_TRIMESTRE', order: 2 }], courses,
})
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GradeComparisonPage />
    </QueryClientProvider>,
  )

describe('Comparar notas', () => {
  beforeEach(() => {
    search = {}
    vi.clearAllMocks()
    service.compare.mockResolvedValue(
      response([course('A', stats(68.5, 1), stats(70, 0)), course('B', stats(48, 5, 28), stats(70, 0))]),
    )
  })

  it('abre con un resumen por curso y su materia más baja', async () => {
    show()
    const row = (await screen.findByText('Primero "B" Secundaria')).closest('tr')!
    expect(row.textContent).toContain('4 de 30 estudiantes')
    expect(row.textContent).toContain('Matemática 48')
  })

  it('pone los paralelos lado a lado, primero donde más se separan', async () => {
    search = { tab: 'parallels' }
    show()
    const row = (await screen.findByText('Matemática')).closest('tr')!
    expect(service.compare).toHaveBeenCalledWith('y')
    expect(row.textContent).toContain('68,5')
    expect(row.textContent).toContain('5 reprueban · 28 de 30 notas')
    expect(row.textContent).toContain('20,5 puntos')
    expect(row.textContent).toContain('Más bajo: Paralelo B')
    // Sin elegir periodo abre el último con notas.
    expect(screen.getByText('1.er trimestre')).toBeInTheDocument()
    const art = screen.getByText('Artes').closest('tr')!
    expect(art.textContent).toContain('Iguales')
    expect(row.compareDocumentPosition(art) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle de Matemática, Paralelo B' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Docente B')).toBeInTheDocument()
    expect(within(drawer).getByText(/La mitad del curso está entre 55 y 71/)).toBeInTheDocument()
  })

  it('en la lista, primero donde más reprueban', async () => {
    search = { tab: 'subjects' }
    show()
    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(rows).toHaveLength(4)
    expect(rows[0].textContent).toContain('Matemática')
    expect(rows[0].textContent).toContain('Primero "B" Secundaria')
    expect(rows[0].textContent).toContain('5 de 28')
  })

  it('avisa si ningún grado tiene más de un paralelo', async () => {
    search = { tab: 'parallels' }
    service.compare.mockResolvedValue(response([course('A', stats(68.5, 1), stats(70, 0))]))
    show()
    expect(await screen.findByText('No hay paralelos para comparar')).toBeInTheDocument()
  })

  it('explica por qué el promedio anual está vacío', async () => {
    search = { period: 'year' }
    show()
    expect(await screen.findByText('Todavía no hay notas publicadas')).toBeInTheDocument()
    expect(screen.getByText(/cuando están publicados todos los trimestres/)).toBeInTheDocument()
  })
})
