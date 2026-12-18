import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { apiErrorMessage } from '@/shared/api/api-error'
import { fileNameFromDisposition, previewPdf } from '@/shared/lib/pdf-preview'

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

/** Genera la planilla de asistencia en PDF y la abre en el visor (el API limita el alcance por rol). */
export function useAttendanceSheetExport() {
  const [isExporting, setIsExporting] = useState(false)

  const exportSheet = async (params: AttendanceSheetParams): Promise<boolean> => {
    const toastId = toast.loading('Generando PDF...', {
      description: 'Armando la planilla de asistencia.',
    })
    setIsExporting(true)
    try {
      const response = await api.post('/reports/attendance-sheet', params, {
        responseType: 'blob',
        timeout: 120000,
      })
      const blob = new Blob([response.data], { type: 'application/pdf' })
      const fileName = fileNameFromDisposition(response.headers?.['content-disposition'], 'Planilla_asistencia.pdf')
      previewPdf(blob, fileName, 'Planilla de asistencia')
      toast.dismiss(toastId)
      return true
    } catch (error) {
      toast.error(apiErrorMessage(error, 'No se pudo generar la planilla en PDF.'), { id: toastId })
      return false
    } finally {
      setIsExporting(false)
    }
  }

  return { isExporting, exportSheet }
}
