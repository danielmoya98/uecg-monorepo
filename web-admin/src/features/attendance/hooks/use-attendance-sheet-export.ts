import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { asApiError } from '@/shared/api/api-error'

export type AttendanceRangeType = 'DAY' | 'WEEK' | 'MONTH' | 'RANGE'

export interface AttendanceSheetParams {
  range: AttendanceRangeType
  date?: string
  from?: string
  to?: string
  classroomIds?: string[]
}

export interface AttendanceExportOptions {
  scope: 'ALL' | 'OWN'
  classrooms: Array<{ id: string; label: string; level: string; shift: string }>
}

async function readBlobError(error: unknown): Promise<string> {
  const data = asApiError(error).response?.data
  try {
    if (data instanceof Blob) {
      const json = JSON.parse(await data.text())
      return Array.isArray(json?.message) ? json.message.join(' ') : json?.message
    }
    const m = data?.message
    return Array.isArray(m) ? m.join(' ') : (m ?? '')
  } catch {
    return ''
  }
}

export function useAttendanceExportOptions(enabled: boolean) {
  return useQuery<AttendanceExportOptions>({
    queryKey: ['attendanceSheetOptions'],
    enabled,
    queryFn: async () => {
      const response = await api.get('/reports/attendance-sheet/options')
      const body = response.data
      return (body?.data !== undefined ? body.data : body) as AttendanceExportOptions
    },
  })
}

/** Descarga la planilla de asistencia en PDF (el API limita el alcance por rol). */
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
      const disposition: string = response.headers?.['content-disposition'] ?? ''
      const match = /filename="?([^";]+)"?/i.exec(disposition)
      const fileName = match?.[1] ?? 'Planilla_asistencia.pdf'

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('Planilla descargada.', { id: toastId })
      return true
    } catch (error) {
      const message = await readBlobError(error)
      toast.error(message || 'No se pudo generar la planilla en PDF.', { id: toastId })
      return false
    } finally {
      setIsExporting(false)
    }
  }

  return { isExporting, exportSheet }
}
