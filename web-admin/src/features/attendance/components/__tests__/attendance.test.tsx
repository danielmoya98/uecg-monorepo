import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom'
import { AttendanceHeader } from '../attendance-header'

// Mock de framer-motion para evitar errores de animación en entorno de pruebas
vi.mock('framer-motion', () => {
  const motion = {
    div: ({ children, ...props }: { children: React.ReactNode; layoutId?: string }) => {
      const domProps = { ...props }
      delete domProps.layoutId
      return <div {...domProps}>{children}</div>
    },
    span: ({ children, ...props }: { children?: React.ReactNode; layoutId?: string }) => {
      const domProps = { ...props } as Record<string, unknown>
      delete domProps.layoutId
      delete domProps.transition
      return <span {...domProps}>{children}</span>
    },
  }
  return {
    motion,
    m: motion,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  }
})

vi.mock('../../api/attendance.service', () => ({
  AttendanceService: { getPendingJustifications: vi.fn().mockResolvedValue([{ id: 'j1' }, { id: 'j2' }]) },
}))

function renderHeader(props: Partial<React.ComponentProps<typeof AttendanceHeader>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <AttendanceHeader activeTab="today" setActiveTab={() => {}} canJustify={true} {...props} />
    </QueryClientProvider>,
  )
}

describe('Módulo Asistencia - Pruebas Unitarias y de Humo', () => {
  describe('AttendanceHeader', () => {
    it('muestra el título y las pestañas diarias de Dirección', () => {
      renderHeader()
      expect(screen.getByText(/Gestión de Asistencia/i)).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /^Hoy$/i })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /Justificaciones/i })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /Portería/i })).toBeInTheDocument()
    })

    it('muestra cuántas solicitudes de tutores esperan revisión', async () => {
      renderHeader()
      expect(await screen.findByText('2')).toBeInTheDocument()
    })

    it('oculta Justificaciones a quien no puede revisarlas', () => {
      renderHeader({ canJustify: false })
      expect(screen.queryByRole('tab', { name: /Justificaciones/i })).not.toBeInTheDocument()
    })

    it('abre el menú de herramientas y cambia a la Estación QR', () => {
      const setActiveTab = vi.fn()
      renderHeader({ setActiveTab })
      fireEvent.click(screen.getByRole('button', { expanded: false, name: /herramientas|Monitor|Estación|Retiro|Inspector/i }))
      fireEvent.click(screen.getByText(/Estación QR/i))
      expect(setActiveTab).toHaveBeenCalledWith('scanner')
    })
  })
})
