import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuditService } from '../api/audit.service'
import { AuditTable } from '../components/audit-table'
import { HistoryDrawer } from '../components/history-drawer'
import { changeText, fieldLabel, valueLabel } from '../lib/change-view'
import type { AuditChange, AuditLog, HistoryItem } from '../types/audit.types'

const grade: AuditChange = {
  id: 'c1', entity: 'Grade', operation: 'UPDATE', label: 'Matemática · 1.er trimestre', studentName: 'Ejemplo Ana',
  diff: [{ field: 'finalScore', before: 45, after: 51 }],
}
const wrap = (ui: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

describe('textos de los cambios', () => {
  it('habla como el colegio', () => {
    expect(valueLabel(true)).toBe('Sí')
    expect(valueLabel(null)).toBe('sin dato')
    expect(valueLabel('EXCUSED', 'status')).toBe('Licencia')
    expect(valueLabel('DIRECTOR', 'roleId')).toBe('Director')
    expect(valueLabel('INSCRITO', 'status')).toBe('Inscrito')
    expect(valueLabel('ACTIVE', 'status', 'User')).toBe('Activa')
    expect(valueLabel('ANA MARÍA', 'names')).toBe('ANA MARÍA')
    expect(valueLabel('2015-01-31T00:00:00.000Z')).toBe('31/01/2015')
    expect(valueLabel('2026-12-19T02:30:00.000Z')).toBe('18/12/2026 22:30')
    expect(fieldLabel('newStrangeField')).toBe('New strange field')
  })

  it('un dato protegido nunca muestra su valor', () => {
    expect(changeText({ field: 'password', masked: true }, 'User')).toBe('Contraseña: cambió (valor protegido)')
  })
})

describe('Auditoría: qué cambió', () => {
  beforeEach(() => vi.restoreAllMocks())
  const log: AuditLog = {
    id: 'l1', createdAt: '2026-12-19T12:00:00Z', method: 'PATCH', route: '/api/v1/grades', statusCode: 200, ipAddress: null, user: null,
    description: 'Guardó calificaciones', changeCount: 1,
  }

  it('pide el detalle solo al abrir la fila', async () => {
    const get = vi.spyOn(AuditService, 'getChanges').mockResolvedValue({ items: [grade], total: 1 })
    wrap(<AuditTable logs={[log, { ...log, id: 'l2', changeCount: 0 }]} isLoading={false} />)
    expect(get).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Ver qué cambió (1)' }))
    expect(await screen.findByText(/Nota: Matemática/)).toBeInTheDocument()
    expect(screen.getByText('45').closest('del')).not.toBeNull()
    expect(screen.getByText('51').closest('ins')).not.toBeNull()
  })
})

describe('historial', () => {
  beforeEach(() => vi.restoreAllMocks())
  const item = (id: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
    id, at: '2026-12-19T12:00:00Z', kind: 'GRADE', title: 'Guardó calificaciones', actor: { name: 'Docente Uno', role: 'DOCENTE' }, changes: [grade], ...over,
  })

  it('muestra quién y qué, y pide lo más antiguo desde el cursor', async () => {
    const get = vi
      .spyOn(AuditService, 'getHistory')
      .mockResolvedValueOnce({ items: [item('1')], nextCursor: 'cursor-1' })
      .mockResolvedValueOnce({ items: [item('2', { kind: 'ATTENDANCE', title: 'Falta del 10/12/2026', changes: undefined, actor: null })], nextCursor: null })
    wrap(<HistoryDrawer target={{ type: 'student', id: 's', name: 'Ejemplo Ana' }} onClose={() => {}} />)
    expect(await screen.findByText(/Docente Uno \(Docente\)/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ver más antiguos' }))
    expect(await screen.findByText('Falta del 10/12/2026')).toBeInTheDocument()
    expect(get).toHaveBeenLastCalledWith('student', 's', { kind: '', cursor: 'cursor-1' })
    expect(screen.getByText('No hay más movimientos.')).toBeInTheDocument()
  })
})
