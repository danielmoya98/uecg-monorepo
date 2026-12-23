import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { ParentMeetingsPage } from '../components/parent-meetings-page'
import type { ParentMeetingList } from '../types/parent-meetings.types'

vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))

const course = { id: 'c1', level: 'SECUNDARIA', grade: 'TERCERO', section: 'A', shift: 'MANANA' }
const meeting = {
  id: 'm1', title: 'Entrega de notas', topics: null, date: '2027-06-04', time: '18:00', place: 'Salón', wholeSchool: false, classroomIds: ['c1'],
  createdBy: 'Asesor Uno', status: 'PAST' as const, canCancel: false, canMarkAttendance: true,
}
const totals = { families: 30, YES: 18, NO: 2, PENDING: 10, attended: 0 }
const guardian = { id: 'g1', fullName: 'Choque Rosa', relationship: 'MADRE', hasApp: true, attending: true, comment: 'Llego 10 minutos tarde', attended: false }
let list: ParentMeetingList

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ParentMeetingsPage />
    </QueryClientProvider>,
  )

describe('Reuniones de padres', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    list = { canInviteAll: false, classrooms: [course], meetings: [{ ...meeting, totals }] }
    vi.mocked(api.get).mockImplementation(async (url: string) => ({
      data: url === '/parent-meetings' ? list : {
        ...meeting,
        rows: ['Ana', 'Beto'].map((n) => ({ enrollmentId: n, student: `Mamani ${n}`, classroom: course, answer: 'YES', guardians: [guardian] })),
      },
    }))
  })

  it('el asesor convoca a su curso sin tener que elegirlo', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'm2' } })
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva reunión' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).queryByLabelText('Tutores de todo el colegio')).not.toBeInTheDocument()
    const submit = within(drawer).getByRole('button', { name: /Convocar/ })
    expect(submit).toBeDisabled()
    const type = (label: string, value: string) => fireEvent.change(within(drawer).getByLabelText(label), { target: { value } })
    type('Motivo', ' Fin de año ')
    type('Fecha', '2027-11-20')
    type('Hora', '18:30')
    type('Lugar', 'Aula 3')
    fireEvent.click(submit)
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/parent-meetings', { title: 'Fin de año', date: '2027-11-20', time: '18:30', place: 'Aula 3', classroomIds: ['c1'] }),
    )
  })

  it('marca la asistencia del tutor en todos sus hijos y la revierte si falla', async () => {
    vi.mocked(api.patch).mockResolvedValueOnce({ data: {} }).mockRejectedValueOnce(new Error('sin red'))
    show()
    expect(await screen.findByText('18')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ver familias de Entrega de notas' }))
    const boxes = await screen.findAllByRole('checkbox', { name: 'Asistió Choque Rosa' })
    expect(boxes).toHaveLength(2)
    fireEvent.click(boxes[0])
    await waitFor(() => expect(boxes[1]).toBeChecked())
    expect(api.patch).toHaveBeenCalledWith('/parent-meetings/m1/attendance', { guardianId: 'g1', attended: true })
    fireEvent.click(boxes[1])
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(boxes[0]).toBeChecked())
  })

  it('explica cuando el docente no asesora ningún curso', async () => {
    list = { canInviteAll: false, classrooms: [], meetings: [] }
    show()
    expect(await screen.findByText('No asesoras ningún curso')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva reunión' })).not.toBeInTheDocument()
  })
})
