import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const request = vi.fn()
vi.mock('../api/reports.service', () => ({ ReportsService: { requestMassiveBulletins: (...a: unknown[]) => request(...a) } }))
const { toast } = vi.hoisted(() => ({ toast: { loading: vi.fn(() => 't1'), success: vi.fn(), error: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import MassiveBulletinsDrawer from '../components/MassiveBulletinsDrawer'

const classrooms = [
  { id: 'c1', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', shift: 'MAÑANA' },
  { id: 'c2', level: 'SECUNDARIA', grade: 'TERCERO', section: 'B', shift: 'MAÑANA' },
]

function setup(onClose = vi.fn(), onStartExport = vi.fn()) {
  render(
    <MassiveBulletinsDrawer
      isOpen
      onClose={onClose}
      academicYearId="y1"
      allowedLevels={['PRIMARIA', 'SECUNDARIA']}
      availableClassrooms={classrooms}
      onStartExport={onStartExport}
    />,
  )
  return { onClose, onStartExport }
}

beforeEach(() => {
  request.mockReset().mockResolvedValue({})
  toast.success.mockReset()
  toast.error.mockReset()
})

describe('MassiveBulletinsDrawer', () => {
  it('todo el colegio: envía solo la gestión y cierra al encolar', async () => {
    const { onClose, onStartExport } = setup()
    fireEvent.click(screen.getByRole('button', { name: /generar archivo zip/i }))
    await waitFor(() => expect(request).toHaveBeenCalledWith({ academicYearId: 'y1' }))
    expect(onStartExport).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('por nivel: el botón queda desactivado hasta elegir el nivel', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: /por nivel/i }))
    const submit = screen.getByRole('button', { name: /generar archivo zip/i })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/seleccionar nivel/i), { target: { value: 'SECUNDARIA' } })
    expect(submit).toBeEnabled()
    fireEvent.click(submit)
    await waitFor(() => expect(request).toHaveBeenCalledWith({ academicYearId: 'y1', level: 'SECUNDARIA' }))
  })

  it('por curso: solo ofrece cursos del nivel elegido', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: /por curso específico/i }))
    fireEvent.change(screen.getByLabelText(/seleccionar nivel/i), { target: { value: 'PRIMARIA' } })
    const options = Array.from((screen.getByLabelText(/seleccionar curso/i) as HTMLSelectElement).options).map((o) => o.value)
    expect(options).toEqual(['', 'c1'])
  })

  it('si el servidor falla avisa y no cierra', async () => {
    request.mockRejectedValue(new Error('500'))
    const { onClose } = setup()
    fireEvent.click(screen.getByRole('button', { name: /generar archivo zip/i }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()
  })
})
