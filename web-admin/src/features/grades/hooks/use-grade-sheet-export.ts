import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/api/client'
import { asApiError } from '@/shared/api/api-error'

export type GradeSheetType = 'TRIMESTER' | 'ANNUAL'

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

/**
 * Descarga la sábana de notas en PDF con el formato oficial de la unidad educativa.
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
      description: 'Armando la sábana con el formato oficial.',
    })
    setIsExporting(true)
    try {
      const response = await api.post('/reports/grade-sheet', params, {
        responseType: 'blob',
        timeout: 120000,
      })
      const blob = new Blob([response.data], { type: 'application/pdf' })

      const disposition: string = response.headers?.['content-disposition'] ?? ''
      const match = /filename="?([^";]+)"?/i.exec(disposition)
      const fileName =
        match?.[1] ?? `Sabana_${params.type === 'ANNUAL' ? 'anual' : 'trimestral'}.pdf`

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('Sábana descargada.', { id: toastId })
    } catch (error) {
      const message = await readBlobError(error)
      toast.error(message || 'No se pudo generar la sábana en PDF.', { id: toastId })
    } finally {
      setIsExporting(false)
    }
  }

  return { isExporting, exportSheet }
}
