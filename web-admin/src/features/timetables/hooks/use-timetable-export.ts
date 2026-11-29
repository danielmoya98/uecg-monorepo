import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { useTimetableVariant } from './use-timetable-variant'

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
    toast.loading('Iniciando lote maestro de horarios...', {
      id: 'timetables-mass-export',
      description: 'Los PDFs por aulas se compilarán en segundo plano.',
    })

    try {
      await api.post(`/timetables/export/zip/start/${academicYearId}`, undefined, { params: { variant } })
    } catch {
      toast.error('Error al solicitar la generación de la exportación masiva.', {
        id: 'timetables-mass-export',
      })
      useExportsStore.getState().setTimetablesExporting(false)
    }
  }

  /**
   * Descarga de PDF individual de forma directa
   */
  const handleDownloadIndividualPDF = async (
    classroomId: string,
    grade: string,
    section: string,
    level: string
  ) => {
    if (!classroomId) return

    const loadingToast = toast.loading('Generando PDF...', {
      description: 'Compilando visualización oficial de horarios...',
    })
    setIsDownloadingPdf(true)

    try {
      const response = await api.get(`/timetables/export/pdf/${classroomId}`, {
        responseType: 'blob',
        params: { variant },
      })

      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const winter = /_Invierno\.pdf/.test(String(response.headers?.['content-disposition'] ?? ''))
      link.setAttribute('download', `Horario_${grade}_${section}_${level}${winter ? '_Invierno' : ''}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('PDF descargado exitosamente.', { id: loadingToast })
    } catch {
      toast.error('Error al generar PDF del aula.', { id: loadingToast })
    } finally {
      setIsDownloadingPdf(false)
    }
  }

  return {
    isExporting,
    isDownloadingPdf,
    handleStartExport,
    handleDownloadIndividualPDF,
  }
}
