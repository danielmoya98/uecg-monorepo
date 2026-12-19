import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { exportPdf } from '@/shared/lib/downloads'
import { fileNameFromDisposition } from '@/shared/lib/pdf-preview'

export type AttendanceRangeType = 'DAY' | 'WEEK' | 'MONTH' | 'RANGE'

export interface AttendanceSheetParams {
  range: AttendanceRangeType
  date?: string
  from?: string
  to?: string
  classroomIds?: string[]
  /** Gestión a exportar (por defecto, la activa). */
  academicYearId?: string
}

export interface AttendanceExportOptions {
  scope: 'ALL' | 'OWN'
  classrooms: Array<{ id: string; label: string; level: string; shift: string }>
}

export function useAttendanceExportOptions(enabled: boolean, academicYearId?: string) {
  return useQuery<AttendanceExportOptions>({
    queryKey: ['attendanceSheetOptions', academicYearId],
    enabled,
    queryFn: async () => {
      const response = await api.get('/reports/attendance-sheet/options', {
        params: academicYearId ? { academicYearId } : {},
      })
      const body = response.data
      return (body?.data !== undefined ? body.data : body) as AttendanceExportOptions
    },
  })
}

const dayLabel = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '')

/** «Semana del 15/12/2026»: distingue una planilla de otra en el centro de descargas. */
function attendanceRangeLabel({ range, date, from, to, classroomIds }: AttendanceSheetParams): string {
  const period = {
    DAY: `Día ${dayLabel(date)}`,
    WEEK: `Semana del ${dayLabel(date)}`,
    MONTH: `Mes ${dayLabel(date).slice(3)}`,
    RANGE: `Del ${dayLabel(from)} al ${dayLabel(to)}`,
  }[range]
  const count = classroomIds?.length ?? 0
  return `${period} · ${count === 0 ? 'todos los cursos' : count === 1 ? '1 curso' : `${count} cursos`}`
}

/** Genera la planilla de asistencia en PDF y la abre en el visor (el API limita el alcance por rol). */
export function useAttendanceSheetExport() {
  const [isExporting, setIsExporting] = useState(false)

  const exportSheet = async (params: AttendanceSheetParams): Promise<boolean> => {
    setIsExporting(true)
    const ok = await exportPdf({
      title: 'Planilla de asistencia',
      detail: attendanceRangeLabel(params),
      errorMessage: 'No se pudo generar la planilla en PDF.',
      run: async () => {
        const response = await api.post('/reports/attendance-sheet', params, {
          responseType: 'blob',
          timeout: 120000,
        })
        return {
          blob: response.data,
          fileName: fileNameFromDisposition(response.headers?.['content-disposition'], 'Planilla_asistencia.pdf'),
        }
      },
    })
    setIsExporting(false)
    return ok
  }

  return { isExporting, exportSheet }
}
