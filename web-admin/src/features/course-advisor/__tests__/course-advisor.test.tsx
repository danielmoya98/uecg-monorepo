import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { MyClassroomPage } from '../components/my-classroom-page'

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useRouteContext: () => ({ user: { permissions: ['read:own:Enrollment'] } }),
  useSearch: () => ({}),
  useNavigate: () => vi.fn(),
}))
vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }))

const course = { id: 'c1', level: 'SECUNDARIA', grade: 'TERCERO', section: 'A', shift: 'MANANA' }
const person = { enrollmentId: 'e1', studentId: 's1', fullName: 'Ejemplo Ana' }
let responses: Record<string, unknown>

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MyClassroomPage />
    </QueryClientProvider>,
  )

describe('Mi curso (asesor)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    responses = {
      '/my-classroom': [{ ...course, students: 1 }],
      '/my-classroom/c1': {
        classroom: course,
        graded: true,
        trimester: 2,
        students: [
          {
            ...person, average: 48, failing: 2, absences: 1, lates: 3, faults: 0,
            alert: { level: 'WATCH', attended: false, reasons: ['2 materias con nota menor a 51'] },
          },
        ],
      },
      '/my-classroom/students/e1': {
        ...person,
        classroom: course,
        graded: true,
        subjects: [{ subject: 'Física', teacher: 'Docente Uno', scores: [60, 40, null] }],
        attendance: {
          totals: { PRESENT: 90, LATE: 3, ABSENT: 1, PARTIAL: 0, ESCAPE: 0, EXCUSED: 0 },
          days: [{ day: '2026-03-02', status: 'ABSENT' }],
        },
        conduct: [],
        alert: null,
        notes: [],
      },
      '/student-observations/e1': { scope: 'ALL', canWrite: true, isAdvisor: true, subjects: [], items: [] },
    }
    vi.mocked(api.get).mockImplementation(async (url: string) => ({ data: responses[url] }))
  })

  it('muestra el curso y guarda una nota del asesor', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'n1' } })
    show()
    expect(await screen.findByText('Ejemplo Ana')).toBeInTheDocument()
    expect(screen.getByText('2 materias con nota menor a 51')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver estudiante: Ejemplo Ana' }))
    const drawer = await screen.findByRole('dialog')
    expect(await within(drawer).findByText('Docente Uno')).toBeInTheDocument()
    expect(within(drawer).getByText('Sin faltas registradas en esta gestión.')).toBeInTheDocument()

    expect(await within(drawer).findByRole('button', { name: 'Nueva observación' })).toBeInTheDocument()

    const save = within(drawer).getByRole('button', { name: 'Guardar nota' })
    expect(save).toBeDisabled()
    fireEvent.change(within(drawer).getByLabelText('Nota para Dirección'), { target: { value: ' Conversé con Ana ' } })
    fireEvent.click(save)
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/my-classroom/students/e1/notes', { note: 'Conversé con Ana' }))
  })

  it('explica cuando el docente no asesora ningún curso', async () => {
    responses['/my-classroom'] = []
    show()
    expect(await screen.findByText('No asesoras ningún curso')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledTimes(1)
  })
})
