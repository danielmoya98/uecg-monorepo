import { api } from '@/shared/api/client'
import { toast } from 'sonner'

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
    console.error('Error descargando archivo:', error)
    toast.error('Error de autorización o red al descargar el archivo', { id: loadingToast })
  }
}
