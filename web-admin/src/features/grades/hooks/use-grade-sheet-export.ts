import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { exportPdf } from '@/shared/lib/downloads'
import { fileNameFromDisposition } from '@/shared/lib/pdf-preview'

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
    /** Curso y trimestre, para reconocer el archivo en el centro de descargas. */
    label?: string
  }) => {
    if (!params.classroomId) {
      toast.error('Selecciona un curso para exportar.')
      return
    }
    if (params.type === 'TRIMESTER' && !params.trimesterId) {
      toast.error('Selecciona un trimestre para exportar.')
      return
    }

    setIsExporting(true)
    const { label, ...body } = params
    await exportPdf({
      title: params.type === 'ANNUAL' ? 'Sábana anual de notas' : 'Sábana trimestral de notas',
      detail: label,
      errorMessage: 'No se pudo generar la sábana en PDF.',
      run: async () => {
        const response = await api.post('/reports/grade-sheet', body, {
          responseType: 'blob',
          timeout: 120000,
        })
        return {
          blob: response.data,
          fileName: fileNameFromDisposition(
            response.headers?.['content-disposition'],
            `Sabana_${params.type === 'ANNUAL' ? 'anual' : 'trimestral'}.pdf`,
          ),
        }
      },
    })
    setIsExporting(false)
  }

  return { isExporting, exportSheet }
}
