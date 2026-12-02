import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import RegencyDashboard from '../regency-dashboard'
import type { RegencyStats } from '../../types/dashboard.types'

let allowed: (action: string, subject: string) => boolean = () => true
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
  useRouteContext: () => ({ can: (a: string, s: string) => allowed(a, s) }),
}))

let stats: RegencyStats | null = null
vi.mock('../../hooks/use-dashboard-stats', () => ({
  useRegencyStats: () => ({ data: stats, isLoading: false }),
}))

const room = { level: 'PRIMARIA', grade: 'SEGUNDO', section: 'A' }
const base: RegencyStats = {
  academicYear: { id: 'y', year: 2028 },
  today: {
    date: '2026-12-01',
    departures: 0,
    attendance: { present: 2, late: 1, absent: 1, partial: 0, escapes: 1, excused: 0, total: 5, rate: 60 },
    escapes: [{ id: 's1', name: 'Quispe Rojas Lucía', classroom: room }],
  },
  pending: { overdueCitations: 1, openCitations: 2, justifications: 0, activeSanctions: 2 },
  citations: [],
  discipline: { leve: 1, grave: 0, muyGrave: 0, repeatOffenders: 0, recent: [] },
  watchlist: [{ id: 's2', name: 'Torrez Aguilar Joaquín', classroom: room, absentPeriods: 1, latePeriods: 3 }],
}

describe('RegencyDashboard', () => {
  beforeEach(() => {
    allowed = () => true
    stats = base
  })

  it('muestra la asistencia de hoy, las fugas por nombre y los pendientes', () => {
    render(<RegencyDashboard />)
    expect(screen.getByText('60%')).toBeInTheDocument()
    expect(screen.getByText('3 de 5')).toBeInTheDocument()
    expect(screen.getByText(/Posibles fugas hoy/i)).toBeInTheDocument()
    expect(screen.getByText('Quispe Rojas Lucía')).toBeInTheDocument()
    expect(screen.getByText('Citaciones vencidas sin cerrar')).toBeInTheDocument()
    expect(screen.getByText('Sanciones en curso')).toBeInTheDocument()
    // Sin licencias pendientes, esa fila no aparece.
    expect(screen.queryByText('Licencias por revisar')).not.toBeInTheDocument()
  })

  it('usa singular y plural según la cantidad', () => {
    render(<RegencyDashboard />)
    expect(screen.getByText('1 falta')).toBeInTheDocument()
    expect(screen.getByText('3 atrasos')).toBeInTheDocument()
    expect(screen.getByText('1 leve')).toBeInTheDocument()
  })

  it('sin asistencia tomada lo explica en vez de mostrar 0 %', () => {
    stats = {
      ...base,
      today: { ...base.today, escapes: [], attendance: { ...base.today.attendance, present: 0, late: 0, absent: 0, escapes: 0, total: 0, rate: null } },
    }
    render(<RegencyDashboard />)
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText(/Todavía no hay asistencia tomada hoy/i)).toBeInTheDocument()
    expect(screen.queryByText(/Posibles fugas hoy/i)).not.toBeInTheDocument()
  })

  it('solo enlaza lo que el rol puede abrir', () => {
    allowed = (_a, s) => !(s === 'Student')
    render(<RegencyDashboard />)
    expect(screen.queryByRole('link', { name: /Estudiantes/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Kárdex y citaciones/i })).toHaveAttribute('href', '/discipline')
  })

  it('sin gestión activa lo avisa', () => {
    stats = null
    render(<RegencyDashboard />)
    expect(screen.getByText(/No hay una gestión escolar activa/i)).toBeInTheDocument()
  })
})
