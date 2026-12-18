import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import StudentsPagination from '../StudentsPagination'
import StudentsFilters from '../StudentsFilters'
import { StudentsHeader } from '../StudentsHeader'

// Mock de @tanstack/react-router
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode, to: string }) => (
    <a href={to} data-testid="mock-link">{children}</a>
  ),
  useNavigate: () => vi.fn(),
  // PageHeader arma las migas desde el menú con la ruta actual.
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) => select({ location: { pathname: '/students' } }),
  useRouteContext: () => ({ user: { permissions: ['read:all:Student'] } }),
}))

describe('Módulo Students - Pruebas Unitarias y de Humo', () => {
  describe('StudentsPagination', () => {
    it('debe renderizar la paginación correctamente', () => {
      render(
        <StudentsPagination
          page={1}
          totalPages={5}
          totalItems={45}
          onPageChange={() => {}}
        />
      )

      expect(screen.getByText(/Mostrando página 1 de 5/i)).toBeInTheDocument()
      expect(screen.getByText(/Total: 45 estudiantes/i)).toBeInTheDocument()
      
      const prevButton = screen.getByRole('button', { name: /Anterior/i })
      const nextButton = screen.getByRole('button', { name: /Siguiente/i })
      
      expect(prevButton).toBeDisabled()
      expect(nextButton).toBeEnabled()
    })

    it('debe activar el callback al pulsar el botón Siguiente', () => {
      const handlePageChange = vi.fn()
      render(
        <StudentsPagination
          page={1}
          totalPages={5}
          totalItems={45}
          onPageChange={handlePageChange}
        />
      )

      const nextButton = screen.getByRole('button', { name: /Siguiente/i })
      fireEvent.click(nextButton)

      expect(handlePageChange).toHaveBeenCalledWith(2)
    })
  })

  describe('StudentsFilters', () => {
    const defaultProps = {
      searchTerm: "",
      onSearchChange: () => {},
      values: { level: "", classroom: "", shift: "", status: "TODOS", gender: "", folder: "" },
      onChange: () => {},
      allowedLevels: ["PRIMARIA", "SECUNDARIA"],
      availableClassrooms: [
        { id: "1", level: "SECUNDARIA", grade: "1", section: "A" },
        { id: "2", level: "SECUNDARIA", grade: "2", section: "B" }
      ],
      viewMode: "table" as const,
      onViewModeChange: () => {}
    }

    it('debe renderizar el input con el valor inicial de búsqueda', () => {
      render(
        <StudentsFilters
          {...defaultProps}
          searchTerm="CARLOS"
        />
      )

      const input = screen.getByPlaceholderText(/BUSCAR ESTUDIANTE/i)
      expect(input).toBeInTheDocument()
      expect(input).toHaveValue('CARLOS')
    })

    it('debe llamar al callback de búsqueda cuando el input cambia de valor', () => {
      const handleSearchChange = vi.fn()
      render(
        <StudentsFilters
          {...defaultProps}
          onSearchChange={handleSearchChange}
        />
      )

      const input = screen.getByPlaceholderText(/BUSCAR ESTUDIANTE/i)
      fireEvent.change(input, { target: { value: 'MARIA' } })

      expect(handleSearchChange).toHaveBeenCalledWith('MARIA')
    })

    it('cambiar de nivel quita el curso elegido', () => {
      const handleChange = vi.fn()
      render(
        <StudentsFilters
          {...defaultProps}
          values={{ ...defaultProps.values, classroom: '1' }}
          onChange={handleChange}
        />
      )
      fireEvent.click(screen.getByRole('button', { name: /Todos los niveles/i }))
      fireEvent.click(screen.getByRole('option', { name: 'Primaria' }))
      expect(handleChange).toHaveBeenCalledWith({ level: 'PRIMARIA', classroom: '' })
    })
  })

  describe('StudentsHeader', () => {
    it('debe renderizar el título y ya no ofrece boletines por curso', () => {
      render(
        <StudentsHeader
          currentYearName="2026"
          canCreateStudent={true}
          isLoaded={true}
          isFetching={false}
          isPending={false}
        />
      )

      // Migas desde el menú lateral: categoría y pantalla, con el mismo nombre del sidebar.
      expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Secretaría & Alumnos')
      expect(screen.getAllByText('Población Escolar').length).toBeGreaterThan(0)

      // Los boletines se consultan en la app móvil: no hay exportación por curso.
      expect(screen.queryByRole('button', { name: /Boletines por Curso/i })).toBeNull()
    })
  })
})
