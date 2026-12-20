import { describe, expect, it } from 'vitest'
import { addDays, clampDay, describePeriod, mondayOf, monthEnd, monthsBetween, schoolDays, spanDays } from '../periods'
import { trimesterOn } from '../current-trimester'
import { hideableColumns } from '../table-view'

describe('períodos', () => {
  it('encuentra el lunes, también desde el domingo y al cambiar de mes o año', () => {
    expect(mondayOf('2026-12-20')).toBe('2026-12-14')
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
    expect(mondayOf('2027-01-01')).toBe('2026-12-28')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })

  it('conoce el fin de mes y los meses de una gestión', () => {
    expect(monthEnd('2028-02')).toBe('2028-02-29')
    expect(monthEnd('2026-12')).toBe('2026-12-31')
    expect(monthsBetween('2026-11-05', '2027-01-02')).toEqual(['2026-11', '2026-12', '2027-01'])
  })

  it('cuenta días corridos y de lunes a viernes', () => {
    expect(spanDays('2026-12-01', '2026-12-31')).toBe(31)
    expect(schoolDays('2026-12-01', '2026-12-31')).toBe(23)
    expect(schoolDays('2026-12-19', '2026-12-20')).toBe(0)
  })

  it('describe el período sin repetir el mes ni el año', () => {
    expect(describePeriod('2026-12-14', '2026-12-18')).toBe('lunes 14 al viernes 18 de diciembre de 2026')
    expect(describePeriod('2026-12-28', '2027-01-01')).toBe('lunes 28 de diciembre de 2026 al viernes 1 de enero de 2027')
    expect(describePeriod('2026-12-18', '2026-12-18')).toBe('viernes 18 de diciembre de 2026')
  })

  it('respeta los topes', () => {
    expect(clampDay('2026-01-01', '2026-02-02', '2026-12-20')).toBe('2026-02-02')
    expect(clampDay('2027-01-01', '2026-02-02', '2026-12-20')).toBe('2026-12-20')
  })
})

describe('trimestre que se cursa', () => {
  const trimesters = [
    { id: '1', academicYearId: 'y', name: 'PRIMER_TRIMESTRE', startDate: '2026-02-02T00:00:00.000Z', endDate: '2026-05-08T00:00:00.000Z', isOpen: false },
    { id: '3', academicYearId: 'y', name: 'TERCER_TRIMESTRE', startDate: '2026-08-31T00:00:00.000Z', endDate: '2026-12-02T00:00:00.000Z', isOpen: true },
  ]
  it('usa las fechas e incluye el primer y el último día', () => {
    expect(trimesterOn(trimesters, '2026-05-08')).toBe('1.er trimestre')
    expect(trimesterOn(trimesters, '2026-08-31')).toBe('3.er trimestre')
    expect(trimesterOn(trimesters, '2026-12-20')).toBeNull()
  })
})

describe('columnas que se pueden ocultar', () => {
  it('deja fuera la casilla, la primera columna, las fijas y las acciones', () => {
    expect(hideableColumns(['', ' Estudiante ', 'Curso  Actual', 'Estado', 'Acción'], ['Estado'])).toEqual([
      { label: 'Curso Actual', position: 3 },
    ])
  })
})
