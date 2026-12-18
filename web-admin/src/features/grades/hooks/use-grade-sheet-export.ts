import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { apiErrorMessage } from '@/shared/api/api-error'
import { fileNameFromDisposition, previewPdf } from '@/shared/lib/pdf-preview'

export type GradeSheetType = 'TRIMESTER' | 'ANNUAL'

/**
 * Genera la sábana de notas en PDF y la abre en el visor previo.
 * El API limita el contenido: los docentes solo reciben sus materias.
 */
export function useGradeSheetExport() {
  const [isExporting, setIsExporting] = useState(false)

  const exportSheet = async (params: {
    type: GradeSheetType
    classroomId: string
    trimesterId?: string
  }) => {
    if (!params.classroomId) {
      toast.error('Selecciona un curso para exportar.')
      return
    }
    if (params.type === 'TRIMESTER' && !params.trimesterId) {
      toast.error('Selecciona un trimestre para exportar.')
      return
    }

    const toastId = toast.loading('Generando PDF...', {
      description: 'Armando la sábana de notas.',
    })
    setIsExporting(true)
    try {
      const response = await api.post('/reports/grade-sheet', params, {
        responseType: 'blob',
        timeout: 120000,
      })
      const blob = new Blob([response.data], { type: 'application/pdf' })

      const fileName = fileNameFromDisposition(
        response.headers?.['content-disposition'],
        `Sabana_${params.type === 'ANNUAL' ? 'anual' : 'trimestral'}.pdf`,
      )
      previewPdf(blob, fileName, params.type === 'ANNUAL' ? 'Sábana anual de notas' : 'Sábana trimestral de notas')
      toast.dismiss(toastId)
    } catch (error) {
      toast.error(apiErrorMessage(error, 'No se pudo generar la sábana en PDF.'), { id: toastId })
    } finally {
      setIsExporting(false)
    }
  }

  return { isExporting, exportSheet }
}
