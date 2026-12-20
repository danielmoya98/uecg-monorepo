import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom'
import { ConfirmDialogHost } from '@/shared/ui'
import { usePdfPreview } from '@/shared/lib/pdf-preview'
import { AttendanceService } from '../../api/attendance.service'
import { StudentJustifications } from '../student-justifications'

vi.mock('../../api/attendance.service', () => ({
  AttendanceService: {
    getStudentJustifications: vi.fn(),
    getJustificationDocument: vi.fn(),
    removeJustificationDocument: vi.fn().mockResolvedValue(undefined),
  },
}))

const row = {
  id: 'j1',
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2026-12-02T00:00:00.000Z',
  reason: 'Control médico',
  status: 'APPROVED' as const,
  createdAt: '2026-12-01T12:00:00.000Z',
  documentFileId: 'f1',
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StudentJustifications enrollmentId="e1" student="Quispe Ana" />
      <ConfirmDialogHost />
    </QueryClientProvider>,
  )

describe('Certificado de una justificación', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    usePdfPreview.getState().close()
    URL.createObjectURL = vi.fn(() => 'blob:foto')
    URL.revokeObjectURL = vi.fn()
    vi.mocked(AttendanceService.getStudentJustifications).mockResolvedValue([row])
  })

  it('muestra la foto en el panel, sin descargarla', async () => {
    vi.mocked(AttendanceService.getJustificationDocument).mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }))
    show()
    expect(await screen.findByText('01/12/2026 al 02/12/2026')).toBeInTheDocument()
    expect(AttendanceService.getJustificationDocument).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Ver certificado/ }))
    expect(await screen.findByAltText('Certificado de Quispe Ana')).toHaveAttribute('src', 'blob:foto')
  })

  it('abre un PDF en el visor del panel', async () => {
    vi.mocked(AttendanceService.getJustificationDocument).mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }))
    show()
    fireEvent.click(await screen.findByRole('button', { name: /Ver certificado/ }))
    await waitFor(() => expect(usePdfPreview.getState().file?.title).toBe('Certificado · Quispe Ana'))
  })

  it('pide confirmación antes de eliminar', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar el certificado' }))
    expect(await screen.findByText(/no se puede recuperar/)).toBeInTheDocument()
    expect(AttendanceService.removeJustificationDocument).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(AttendanceService.removeJustificationDocument).toHaveBeenCalledWith('j1'))
  })

  it('sin archivo no ofrece abrirlo', async () => {
    vi.mocked(AttendanceService.getStudentJustifications).mockResolvedValue([{ ...row, documentFileId: null }])
    show()
    expect(await screen.findByText('Control médico')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ver certificado/ })).not.toBeInTheDocument()
  })
})
