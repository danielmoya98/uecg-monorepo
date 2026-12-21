import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { pickOption } from '@/shared/tests/pick-option'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { StudentsService } from '../../api/students.service'
import ImportStudentsPage from '../import-students-page'

const mapping = { Nombres: 'Nombre', CI_Estudiante: 'CI', Fecha_Nacimiento: 'Nacimiento', Genero: 'Sexo', CI_Tutor: 'CI apoderado' }
const base = {
  headers: [...Object.values(mapping), 'Apoderado'],
  samples: { Nombre: 'ANA' },
  mapping,
  freeSeats: 5,
  total: 2,
  errorCount: 1,
  warningCount: 0,
  rows: [
    { row: 2, name: 'ANA', errors: [], warnings: [] },
    { row: 3, name: 'LUIS', errors: ['Ya está inscrito en esta gestión'], warnings: [] },
  ],
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(AcademicYearsService, 'getCurrent').mockResolvedValue({ id: 'y1', year: 2026 } as never)
  vi.spyOn(ClassroomsService, 'getAll').mockResolvedValue({
    data: [{ id: 'c1', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA' }],
  } as never)
})

describe('Importar estudiantes', () => {
  it('curso → archivo → columnas → revisar → importar, sin guardar antes del final', async () => {
    const preview = vi
      .spyOn(StudentsService, 'previewImport')
      .mockImplementation(async (_y, p) => ({ ...base, mapping: p.mapping ?? mapping }))
    const importExcel = vi
      .spyOn(StudentsService, 'importExcel')
      .mockResolvedValue({ successCount: 1, errorCount: 1, errors: ['Fila 3: Ya está inscrito'], pendingRudeCount: 1 })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ImportStudentsPage />
      </QueryClientProvider>,
    )
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))

    next()
    expect(await screen.findByText('Elige el curso')).toBeInTheDocument()
    await waitFor(() => expect(ClassroomsService.getAll).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('combobox', { name: /Curso/ }))
    fireEvent.click(await screen.findByRole('option', { name: /Primaria/ }))
    next()

    fireEvent.change(await screen.findByLabelText('Archivo Excel'), { target: { files: [new File(['x'], 'lista.xlsx')] } })
    next()

    // Falta relacionar un dato obligatorio: no avanza.
    expect(await screen.findByText('Ejemplo: ANA')).toBeInTheDocument()
    next()
    expect(await screen.findByText('Obligatoria')).toBeInTheDocument()
    expect(preview).toHaveBeenCalledTimes(1)
    pickOption(screen.getByRole('combobox', { name: /Nombres del tutor/ }), 'Apoderado')
    next()

    expect(await screen.findByText('1 de 2 filas se pueden importar.')).toBeInTheDocument()
    expect(preview).toHaveBeenLastCalledWith('y1', expect.objectContaining({ mapping: { ...mapping, Nombres_Tutor: 'Apoderado' } }))
    expect(screen.getByText('Ya está inscrito en esta gestión')).toBeInTheDocument()
    expect(importExcel).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Importar 1 estudiante' }))
    expect(await screen.findByText(/1 estudiante quedó inscrito en/)).toBeInTheDocument()
  // Recorre todo el asistente: con la PC cargada pasa de los 5 s por defecto.
  }, 20_000)
})
