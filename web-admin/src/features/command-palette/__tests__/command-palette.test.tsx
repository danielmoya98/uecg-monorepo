import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const navigate = vi.fn()
let permissions: string[] = []

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useRouter: () => ({ navigate }),
    useRouteContext: () => ({
      user: { id: 'u1', permissions },
      can: (a: string, s: string) => permissions.includes(`${a}:${s}`) || permissions.includes('manage:all:all'),
    }),
  }
})

const getEnrollments = vi.fn()
const getClassrooms = vi.fn()
vi.mock('@/features/enrollments/api/enrollments.service', () => ({
  EnrollmentsService: { getAll: (...a: unknown[]) => getEnrollments(...a) },
}))
vi.mock('@/features/classrooms/api/classrooms.service', () => ({
  ClassroomsService: { getAll: (...a: unknown[]) => getClassrooms(...a) },
}))
vi.mock('@/features/academic-years/api/academic-years.service', () => ({
  AcademicYearsService: {
    getCurrent: async () => ({ id: 'year-2026' }),
    getAll: async () => ({ data: [{ id: 'year-2026', year: 2026, status: 'ACTIVE', startDate: '2026-02-02' }] }),
    getById: async () => ({ id: 'year-2026', year: 2026, status: 'ACTIVE', startDate: '2026-02-02' }),
  },
}))

import { CommandPalette } from '../components/command-palette'

const DIRECTION = ['read:all:Enrollment', 'read:all:Student', 'write:any:Enrollment', 'create:any:Identity']

function setup(perms: string[]) {
  permissions = perms
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrap = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  render(<CommandPalette />, { wrapper: wrap })
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
  return screen.getByRole('combobox')
}

beforeEach(() => {
  navigate.mockReset()
  getEnrollments.mockReset()
  getClassrooms.mockReset()
  localStorage.clear()
  getEnrollments.mockResolvedValue({
    data: [
      {
        id: 'enr-1',
        studentId: 'st-1',
        status: 'INSCRITO',
        student: { names: 'Wendy', lastNamePaterno: 'Mamani', lastNameMaterno: 'Arias', rudeCode: '80730145A' },
        classroom: { grade: 'SEGUNDO', section: 'A', level: 'SECUNDARIA' },
      },
    ],
  })
  getClassrooms.mockResolvedValue({ data: [{ id: 'cl-1', grade: 'SEGUNDO', section: 'A', level: 'SECUNDARIA', shift: 'MAÑANA' }] })
})

describe('CommandPalette', () => {
  it('Ctrl+K abre el buscador con acciones rápidas y módulos permitidos', () => {
    setup(DIRECTION)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Nueva inscripción/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Mi perfil/i })).toBeInTheDocument()
  })

  it('busca estudiantes y Enter abre su kárdex en Población escolar', async () => {
    const input = setup(DIRECTION)
    fireEvent.change(input, { target: { value: 'mamani' } })
    expect(await screen.findByRole('option', { name: /Mamani Arias Wendy/i })).toBeInTheDocument()
    expect(getEnrollments).toHaveBeenCalledWith(expect.objectContaining({ search: 'mamani', academicYearId: 'year-2026', limit: 6 }))
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', expect.stringContaining('student')))
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(navigate).toHaveBeenCalledWith({ href: '/students?q=80730145A&enrollment=enr-1&open=kardex' })
  })

  it('las flechas recorren los resultados (con vuelta al inicio)', async () => {
    const input = setup(DIRECTION)
    fireEvent.change(input, { target: { value: 'segundo' } })
    await waitFor(() => expect(screen.getAllByRole('option', { name: /Segundo "A" · Secundaria/i }).length).toBeGreaterThan(1))
    const options = () => screen.getAllByRole('option')
    expect(options()[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(options()[1]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(options()[options().length - 1]).toHaveAttribute('aria-selected', 'true')
  })

  it('un CI completo marca la coincidencia exacta', async () => {
    const input = setup(DIRECTION)
    fireEvent.change(input, { target: { value: '10582028' } })
    expect(await screen.findByText('CI exacto')).toBeInTheDocument()
  })

  it('sin lectura general de estudiantes no consulta estudiantes (solo módulos y acciones)', async () => {
    const input = setup(['read:own:Student'])
    fireEvent.change(input, { target: { value: 'mamani' } })
    await new Promise((r) => setTimeout(r, 400))
    expect(getEnrollments).not.toHaveBeenCalled()
    expect(getClassrooms).not.toHaveBeenCalled()
    expect(screen.queryByText('Estudiantes')).not.toBeInTheDocument()
  })

  it('Ctrl+Enter abre en otra pestaña y el elegido queda en recientes', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const input = setup(DIRECTION)
    fireEvent.change(input, { target: { value: 'mamani' } })
    await screen.findByRole('option', { name: /Mamani Arias Wendy/i })
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', expect.stringContaining('student')))
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })
    expect(open).toHaveBeenCalledWith('/students?q=80730145A&enrollment=enr-1&open=kardex', '_blank', 'noopener')
    fireEvent.change(input, { target: { value: '' } })
    expect(await screen.findByText('Recientes')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Mamani Arias Wendy/i })).toBeInTheDocument()
    open.mockRestore()
  })
})
