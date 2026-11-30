import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('../components/student-carnet-pdf', () => ({
  CarnetPdfViewer: () => <div>visor-pdf</div>,
  CarnetPdfDownload: () => <button type="button">Descargar PDF</button>,
}))

import { StudentCarnetDrawer } from '../components/student-carnet-drawer'
import type { Enrollment, QRAccessResult } from '../types/identity.types'

const enrollment: Enrollment = {
  id: 'e1',
  student: { id: 's1', names: 'Ana', lastNamePaterno: 'Rojas' },
  classroom: { id: 'c1', grade: 'PRIMERO', section: 'A', shift: 'MANANA', level: 'SECUNDARIA' },
  academicYear: { id: 'y1', year: 2026, status: 'ACTIVE' },
}

const active: QRAccessResult = {
  isActive: true,
  status: 'ACTIVE',
  qr: 'data:image/png;base64,xx',
  history: [
    { id: 'h1', version: 2, reason: 'REPOSICION_PERDIDA', note: 'recreo', createdAt: '2026-11-20T10:00:00Z', issuedBy: 'Dirección' },
  ],
}

function setup(qrData: QRAccessResult, extra: Partial<Parameters<typeof StudentCarnetDrawer>[0]> = {}) {
  const props = {
    isOpen: true,
    onClose: vi.fn(),
    enrollment,
    qrData,
    isLoadingQr: false,
    isGenerating: false,
    isRevoking: false,
    onGenerate: vi.fn(),
    onRevoke: vi.fn(),
    onReissue: vi.fn().mockResolvedValue({}),
    canManageIdentity: true,
    ...extra,
  }
  render(<StudentCarnetDrawer {...props} />)
  return props
}

describe('StudentCarnetDrawer · reposición e historial', () => {
  it('repone por deterioro en un paso con el detalle escrito', async () => {
    const props = setup(active)
    fireEvent.click(screen.getByRole('button', { name: /reponer carnet/i }))
    fireEvent.click(screen.getByLabelText(/roto o ilegible/i))
    fireEvent.change(screen.getByPlaceholderText(/recreo/i), { target: { value: 'se mojó' } })
    fireEvent.click(screen.getByRole('button', { name: /anular y emitir nuevo/i }))
    await waitFor(() => expect(props.onReissue).toHaveBeenCalledWith('DETERIORO', 'se mojó'))
    await waitFor(() => expect(screen.queryByRole('button', { name: /anular y emitir nuevo/i })).toBeNull())
  })

  it('muestra el historial con quién y por qué', () => {
    setup(active)
    fireEvent.click(screen.getByRole('button', { name: /historial del carnet/i }))
    expect(screen.getByText(/repuesto por pérdida/i)).toBeTruthy()
    expect(screen.getByText(/recreo/)).toBeTruthy()
    expect(screen.getByText(/1 reposición/)).toBeTruthy()
  })

  it('distingue un carnet anulado de uno nunca emitido', () => {
    setup({ isActive: false, qr: null, status: 'REVOKED' })
    expect(screen.getByText(/carnet anulado/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /emitir carnet nuevo/i })).toBeTruthy()
  })
})
