import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { SurveysPage } from '../components/surveys-page'
import { audienceLabel } from '../lib'
import type { Survey, SurveyList } from '../types/surveys.types'

vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))

const course = (id: string, level: string, section: string) => ({ id, level, grade: 'TERCERO', section, shift: 'MANANA' })
const classrooms = [course('p1', 'PRIMARIA', 'A'), course('p2', 'PRIMARIA', 'B'), course('s1', 'SECUNDARIA', 'A')]
const survey: Survey = {
  id: 'e1', question: '¿Qué horario prefieres?', closesOn: '2027-06-04', open: true, wholeSchool: true, classroomIds: [], createdBy: 'Directora',
  families: 30, familiesReplied: 12, answers: 16, options: [{ id: 'o1', text: 'Mañana', votes: 12 }, { id: 'o2', text: 'Tarde', votes: 4 }],
}
let list: SurveyList

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SurveysPage />
    </QueryClientProvider>,
  )

describe('Encuestas a las familias', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    list = { minAnswers: 3, classrooms, surveys: [survey] }
    vi.mocked(api.get).mockImplementation(async () => ({ data: list }))
  })

  it('muestra porcentajes y cuántas familias faltan', async () => {
    show()
    expect(await screen.findByText('75 % (12)')).toBeInTheDocument()
    expect(screen.getByText('25 % (4)')).toBeInTheDocument()
    expect(screen.getByText('18')).toBeInTheDocument()
  })

  it('con muy pocas respuestas no muestra los votos', async () => {
    list.surveys = [{ ...survey, answers: 2, options: survey.options.map((o) => ({ ...o, votes: null })) }]
    show()
    expect(await screen.findByText(/desde 3 respuestas.*Hay 2/)).toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('publica para un nivel con las opciones escritas', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'e2' } })
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva encuesta' }))
    const drawer = within(await screen.findByRole('dialog'))
    const type = (label: string, value: string) => fireEvent.change(drawer.getByLabelText(label), { target: { value } })
    type('Pregunta', ' ¿Vendrán al festival? ')
    const soon = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
    type('Último día para responder', soon)
    fireEvent.click(drawer.getByRole('button', { name: 'Agregar opción' }))
    const submit = drawer.getByRole('button', { name: /Publicar/ })
    type('Opción 3', ' sí ')
    expect(submit).toBeDisabled()
    type('Opción 3', 'Tal vez')
    fireEvent.click(drawer.getByLabelText('Solo Primaria'))
    fireEvent.click(submit)
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/surveys', {
        question: '¿Vendrán al festival?', options: ['Sí', 'No', 'Tal vez'], closesOn: soon, classroomIds: ['p1', 'p2'],
      }),
    )
  })

  it('nombra al público por nivel cuando están todos sus cursos', () => {
    expect(audienceLabel({ wholeSchool: false, classroomIds: ['p1', 'p2'] }, classrooms)).toBe('Primaria')
    expect(audienceLabel({ wholeSchool: false, classroomIds: ['p1'] }, classrooms)).toMatch(/"A" Primaria/)
    expect(audienceLabel({ wholeSchool: false, classroomIds: [] }, classrooms)).toBe('Cursos eliminados')
  })
})
