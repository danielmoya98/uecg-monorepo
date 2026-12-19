import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { useTimetableVariant, type TimetableVariant } from './use-timetable-variant'
import { exportPdf, failLot, queueLot } from '@/shared/lib/downloads'
import { apiErrorMessage } from '@/shared/api/api-error'

const VARIANT_LABEL: Record<TimetableVariant, string> = {
  auto: 'Horario vigente',
  normal: 'Horario regular',
  winter: 'Horario de invierno',
}

export function useTimetableExport(academicYearId?: string) {
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)
  const isExporting = useExportsStore((state) => state.isTimetablesExporting)
  const variant = useTimetableVariant((s) => s.variant)

  /**
   * Encolar exportación masiva (ZIP) de la Gestión Académica actual (asíncrona)
   */
  const handleStartExport = async () => {
    if (!academicYearId) return

    useExportsStore.getState().setTimetablesExporting(true)
    queueLot('timetables', () => void handleStartExport())
    toast.loading('Iniciando lote maestro de horarios...', {
      id: 'timetables-mass-export',
      description: 'Los PDFs por aulas se compilarán en segundo plano.',
    })

    try {
      await api.post(`/timetables/export/zip/start/${academicYearId}`, undefined, { params: { variant } })
    } catch (error) {
      const message = apiErrorMessage(error, 'No se pudo iniciar el lote de horarios.')
      failLot('timetables', message)
      toast.error(message, { id: 'timetables-mass-export', description: undefined })
      useExportsStore.getState().setTimetablesExporting(false)
    }
  }

  /**
   * PDF del horario de un curso: se abre en el visor previo
   */
  const handleDownloadIndividualPDF = async (
    classroomId: string,
    grade: string,
    section: string,
    level: string
  ) => {
    if (!classroomId) return

    setIsDownloadingPdf(true)
    const course = `${grade} "${section}" ${level}`
    await exportPdf({
      title: `Horario · ${course}`,
      detail: VARIANT_LABEL[variant],
      errorMessage: 'No se pudo generar el PDF del horario.',
      run: async () => {
        const response = await api.get(`/timetables/export/pdf/${classroomId}`, {
          responseType: 'blob',
          params: { variant },
        })
        const winter = /_Invierno\.pdf/.test(String(response.headers?.['content-disposition'] ?? ''))
        return {
          blob: response.data,
          fileName: `Horario_${grade}_${section}_${level}${winter ? '_Invierno' : ''}.pdf`,
        }
      },
    })
    setIsDownloadingPdf(false)
  }

  return {
    isExporting,
    isDownloadingPdf,
    handleStartExport,
    handleDownloadIndividualPDF,
  }
}
