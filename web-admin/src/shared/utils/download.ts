import { api } from '@/shared/api/client'
import { apiErrorMessage } from '@/shared/api/api-error'
import { toast } from 'sonner'
import { logger } from '@/shared/utils/logger'

/**
 * Descarga de manera confiable un archivo binario desde la API autenticada mediante Blob y URL de objeto.
 */
export async function downloadFileFromApi(endpoint: string, defaultFileName: string) {
  const loadingToast = toast.loading('Descargando archivo...', {
    description: defaultFileName,
  })
  try {
    const response = await api.get(endpoint, { responseType: 'blob' })
    const contentType = response.headers['content-type']
    const blob = new Blob([response.data], {
      type: typeof contentType === 'string' ? contentType : 'application/zip',
    })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', defaultFileName)
    document.body.appendChild(link)
    link.click()
    link.parentNode?.removeChild(link)
    window.URL.revokeObjectURL(url)

    toast.success('Descarga completada', { id: loadingToast })
  } catch (error) {
    logger.error('Error descargando archivo:', error)
    toast.error(apiErrorMessage(error, 'No se pudo descargar el archivo. Intenta de nuevo.'), { id: loadingToast })
  }
}

/** Ofrece al usuario un Blob generado en el navegador como archivo descargable. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
