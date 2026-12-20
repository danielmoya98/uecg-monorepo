import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import { ClassroomSelector } from '../classroom-selector'
import { AssignmentsTable } from '../assignments-table'
import type { ComponentProps } from 'react'
import { countPeriods, courseProgress } from '../../lib/workload'
import type { Classroom } from '@/features/classrooms/types/classrooms.types'
import type { TeacherAssignment } from '../../types/teacher-assignments.types'

const mockClassrooms: Classroom[] = [
  {
    id: 'c1',
    level: 'SECUNDARIA',
    shift: 'MANANA',
    grade: 'Primero',
    section: 'A',
    capacity: 35,
    advisor: null,
    academicYear: null,
    baseRoom: null,
  },
  {
    id: 'c2',
    level: 'PRIMARIA',
    shift: 'TARDE',
    grade: 'Segundo',
    section: 'B',
    capacity: 30,
    advisor: null,
    academicYear: null,
    baseRoom: null,
  },
]

const mockAssignments: TeacherAssignment[] = [
  {
    id: 'a1',
    classroom: mockClassrooms[0],
    subject: {
      id: 's1',
      name: 'Matemática',
      level: 'SECUNDARIA',
    },
    teacher: {
      id: 't1',
      fullName: 'Juan Perez',
    },
  },
]

const renderSelector = (props: Partial<ComponentProps<typeof ClassroomSelector>> = {}) =>
  render(
    <ClassroomSelector
      classrooms={mockClassrooms}
      selectedId="c1"
      onSelect={() => {}}
      search=""
      onSearchChange={() => {}}
      level=""
      onLevelChange={() => {}}
      onClearFilters={() => {}}
      {...props}
    />,
  )

const openMenu = () => fireEvent.keyDown(screen.getByRole('button', { name: 'Más acciones: Matemática' }), { key: 'Enter' })

describe('Módulo Teacher Assignments - Pruebas Unitarias', () => {
  describe('ClassroomSelector', () => {
    it('debe renderizar la lista de cursos correctamente', () => {
      renderSelector({ progress: new Map([['c1', { assigned: 5, total: 8 }]]) })

      // Agrupada por nivel, Primaria primero, con código corto, turno y avance.
      expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Primaria', 'Secundaria'])
      expect(screen.getByText('1A')).toBeInTheDocument()
      expect(screen.getByText('2B')).toBeInTheDocument()
      expect(screen.getByText('· Mañana')).toBeInTheDocument()
      expect(screen.getByLabelText('5 de 8 materias con docente')).toBeInTheDocument()
    })

    it('busca por código y filtra por nivel', () => {
      renderSelector({ search: '2b' })
      expect(screen.getByText('2B')).toBeInTheDocument()
      expect(screen.queryByText('1A')).not.toBeInTheDocument()
    })

    it('calcula el avance y los períodos por semana', () => {
      const subjects = [{ level: 'SECUNDARIA' as const }, { level: 'SECUNDARIA' as const }, { level: 'PRIMARIA' as const }]
      const progress = courseProgress(mockClassrooms, mockAssignments, subjects)
      expect(progress.get('c1')).toEqual({ assigned: 1, total: 2 })
      expect(progress.get('c2')).toEqual({ assigned: 0, total: 1 })
      const slots = ['a1', 'a1', 'a2'].map((teacherAssignmentId) => ({ teacherAssignmentId }))
      expect([...countPeriods(slots)]).toEqual([['a1', 2], ['a2', 1]])
    })

    it('debe disparar el callback onSelect al pulsar un curso', () => {
      const handleSelect = vi.fn()
      renderSelector({ onSelect: handleSelect })

      const secondBtn = screen.getByText('2B').closest('button')
      expect(secondBtn).toBeInTheDocument()
      if (secondBtn) {
        fireEvent.click(secondBtn)
      }

      expect(handleSelect).toHaveBeenCalledWith(mockClassrooms[1])
    })
  })

  describe('AssignmentsTable', () => {
    it('debe mostrar mensaje vacío cuando no hay asignaciones', () => {
      render(
        <AssignmentsTable
          assignments={[]}
          isFetching={false}
          onDeleteRequest={() => {}}
          canManage={true}
        />
      )

      expect(screen.getByText(/Este curso aún no tiene materias asignadas/i)).toBeInTheDocument()
    })

    it('debe renderizar las asignaciones en la tabla con la cabecera correspondiente', () => {
      render(
        <AssignmentsTable
          assignments={mockAssignments}
          isFetching={false}
          onDeleteRequest={() => {}}
          canManage={true}
          periods={new Map([['a1', 6]])}
        />
      )

      expect(screen.getAllByText('6')).toHaveLength(2) // fila y total del curso
      expect(screen.getByText('Matemática')).toBeInTheDocument()
      expect(screen.getByText('Juan Perez')).toBeInTheDocument()
      openMenu()
      expect(screen.getByRole('menuitem', { name: 'Eliminar asignación' })).toBeInTheDocument()
    })

    it('debe disparar onDeleteRequest al pulsar el botón de eliminar', () => {
      const handleDelete = vi.fn()
      render(
        <AssignmentsTable
          assignments={mockAssignments}
          isFetching={false}
          onDeleteRequest={handleDelete}
          canManage={true}
        />
      )

      openMenu()
      fireEvent.click(screen.getByRole('menuitem', { name: 'Eliminar asignación' }))

      expect(handleDelete).toHaveBeenCalledWith(mockAssignments[0])
    })

    it('debe disparar onReassignRequest al pulsar el botón de reasignar', () => {
      const handleReassign = vi.fn()
      render(
        <AssignmentsTable
          assignments={mockAssignments}
          isFetching={false}
          onDeleteRequest={() => {}}
          onReassignRequest={handleReassign}
          canManage={true}
        />
      )

      const reassignBtn = screen.getByRole('button', { name: 'Cambiar docente: Matemática' })
      fireEvent.click(reassignBtn)

      expect(handleReassign).toHaveBeenCalledWith(mockAssignments[0])
    })

    it('no debe renderizar la columna "Acciones" ni los botones si canManage es false', () => {
      render(
        <AssignmentsTable
          assignments={mockAssignments}
          isFetching={false}
          onDeleteRequest={() => {}}
          canManage={false}
        />
      )

      expect(screen.queryByRole('button', { name: 'Más acciones: Matemática' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Cambiar docente: Matemática' })).not.toBeInTheDocument()
      expect(screen.queryByText('Acciones')).not.toBeInTheDocument()
    })
  })
})
