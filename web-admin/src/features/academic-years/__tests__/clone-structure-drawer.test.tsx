import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AcademicYearsService } from '../api/academic-years.service'
import CloneStructureDrawer from '../components/clone-structure-drawer'

vi.mock('../api/academic-years.service', () => ({
  AcademicYearsService: { getAll: vi.fn(), previewClone: vi.fn(), cloneStructure: vi.fn() },
}))
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}))
const service = vi.mocked(AcademicYearsService)
const target = { id: 'n', year: 2027, status: 'PLANNING' } as never

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CloneStructureDrawer target={target} onClose={() => {}} />
    </QueryClientProvider>,
  )

beforeEach(() => {
  vi.clearAllMocks()
  service.getAll.mockResolvedValue({
    data: [target, { id: 'a', year: 2025 }, { id: 'b', year: 2026 }],
    meta: { total: 3, totalPages: 1 },
  } as never)
  service.previewClone.mockResolvedValue({
    source: { id: 'b', year: 2026 },
    target: { id: 'n', year: 2027 },
    classrooms: { total: 12, existing: 2 },
    baseRooms: 10,
    advisors: 9,
    assignments: { total: 122, existing: 0, inactiveSubjects: 0 },
    slots: 382,
    missingTeachers: [{ id: 'ido', fullName: 'Docente Retirado', assignments: 3 }],
    teachers: [{ id: 't2', fullName: 'Docente Nuevo' }],
  })
})

it('propone la gestión anterior, pide reemplazo y muestra lo que falta', async () => {
  service.cloneStructure.mockResolvedValue({
    sourceYear: 2026, targetYear: 2027, classrooms: 10, assignments: 122, slots: 380, withoutTeacher: 0, clashes: [{ level: 'SECUNDARIA', grade: 'TERCERO', section: 'A', subject: 'Artes', dayOfWeek: 4, period: '5to Periodo' }],
  })
  open()
  expect(await screen.findByText('10 cursos nuevos')).toBeInTheDocument()
  expect(service.previewClone).toHaveBeenCalledWith('n', 'b')
  expect(screen.getByText(/3 materias quedarán sin docente/)).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText(/Docente Retirado/, { selector: 'select' }), { target: { value: 't2' } })
  expect(screen.queryByText(/sin docente y sin horario/)).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Copiar a la 2027' }))

  expect(await screen.findByText('La gestión 2027 ya tiene su estructura')).toBeInTheDocument()
  expect(service.cloneStructure).toHaveBeenCalledWith('n', {
    sourceYearId: 'b',
    cloneBaseRooms: true,
    cloneAdvisors: false,
    cloneAssignments: true,
    cloneSchedule: true,
    replacements: [{ teacherId: 'ido', replacementId: 't2' }],
  })
  expect(screen.getByText(/1 periodo no entró/)).toBeInTheDocument()
  expect(screen.getByText('Jueves, 5to Periodo')).toBeInTheDocument()
})

it('sin materias tampoco copia el horario ni pide reemplazos', async () => {
  service.cloneStructure.mockResolvedValue({
    sourceYear: 2026, targetYear: 2027, classrooms: 0, assignments: 0, slots: 0, withoutTeacher: 0, clashes: [],
  })
  open()
  fireEvent.click(await screen.findByLabelText(/Materias y docentes/))
  expect(screen.getByLabelText(/Horario semanal/)).toBeDisabled()
  expect(screen.queryByText(/Docente Retirado/)).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Copiar a la 2027' }))
  await waitFor(() =>
    expect(service.cloneStructure.mock.calls[0][1]).toMatchObject({ cloneAssignments: false, cloneSchedule: false, replacements: [] }),
  )
  expect(await screen.findByText('La 2027 ya tenía todo lo que elegiste')).toBeInTheDocument()
})
