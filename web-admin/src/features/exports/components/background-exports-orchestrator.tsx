import { useEffect } from 'react'
import { toast } from 'sonner'
import { useSocket } from '@/features/identity/providers/socket-provider'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { playNotificationSound } from '@/shared/utils/sound'
import { downloadFileFromApi } from '@/shared/utils/download'

export function BackgroundExportsOrchestrator() {
  const socket = useSocket()
  const { setCarnetsExporting, setTimetablesExporting } = useExportsStore()

  useEffect(() => {
    if (!socket) return

    // 1. CARNETS Y QR POR LOTE
    const handleCarnetsProgress = (data: { current: number; total: number; percentage: number }) => {
      setCarnetsExporting(true, {
        current: data.current,
        total: data.total,
        percentage: data.percentage,
      })

      toast.loading(`Generando Carnets QR: ${data.percentage}%`, {
        id: 'carnets-mass-export',
        description: `Procesando ${data.current} de ${data.total} estudiantes en segundo plano...`,
        duration: Infinity,
      })
    }

    const handleCarnetsFailed = (data: { message?: string }) => {
      setCarnetsExporting(false, null)
      toast.error('Error al generar carnets', {
        id: 'carnets-mass-export',
        description: data.message || 'No se pudo completar el lote de carnets.',
        duration: 8000,
      })
    }

    const handleCarnetsReady = (data: {
      fileName: string
      generated?: number
      skipped?: number
      skippedNames?: string[]
    }) => {
      setCarnetsExporting(false, null)
      playNotificationSound()

      // Descarga automática sin bloquear al usuario
      downloadFileFromApi(`/identity/export/zip/download/${data.fileName}`, data.fileName)

      const skipped = data.skipped ?? 0
      // Los carnets que fallaron no se omiten en silencio: se nombran y van listados en el ZIP.
      const notify = skipped > 0 ? toast.warning : toast.success
      const names = (data.skippedNames ?? []).slice(0, 3).join(', ')
      notify(skipped > 0 ? `Lote generado con ${skipped} carnet(s) faltante(s)` : '¡Lote de Carnets Generado!', {
        id: 'carnets-mass-export',
        description:
          skipped > 0
            ? `Se generaron ${data.generated ?? 0}. Faltan: ${names}${skipped > 3 ? '…' : ''}. La lista completa está en NO_GENERADOS.txt; genéralos uno por uno desde Estudiantes.`
            : 'El archivo ZIP se ha descargado y está listo para imprenta.',
        duration: 10000,
        action: {
          label: 'Descargar de nuevo',
          onClick: () =>
            downloadFileFromApi(`/identity/export/zip/download/${data.fileName}`, data.fileName),
        },
      })
    }

    // 2. HORARIOS ESCOLARES POR LOTE
    const handleTimetablesProgress = (data: { current: number; total: number; percentage: number }) => {
      setTimetablesExporting(true, {
        current: data.current,
        total: data.total,
        percentage: data.percentage,
      })

      toast.loading(`Compilando Horarios: ${data.percentage}%`, {
        id: 'timetables-mass-export',
        description: `Generando PDF para ${data.current} de ${data.total} cursos...`,
        duration: Infinity,
      })
    }

    const handleTimetablesFailed = (data: { message?: string }) => {
      setTimetablesExporting(false, null)
      toast.error('Error al generar horarios', {
        id: 'timetables-mass-export',
        description: data.message || 'No se pudo completar la matriz de horarios.',
        duration: 8000,
      })
    }

    const handleTimetablesReady = (data: { fileName: string }) => {
      setTimetablesExporting(false, null)
      playNotificationSound()

      // Descarga automática sin bloquear al usuario
      downloadFileFromApi(`/timetables/export/zip/download/${data.fileName}`, data.fileName)

      toast.success('¡Lote Maestro de Horarios Generado!', {
        id: 'timetables-mass-export',
        description: 'La matriz completa de horarios en ZIP se ha descargado.',
        duration: 10000,
        action: {
          label: 'Descargar de nuevo',
          onClick: () =>
            downloadFileFromApi(`/timetables/export/zip/download/${data.fileName}`, data.fileName),
        },
      })
    }

    // 3. LIBRETAS ESCOLARES (REPORTS)
    const handleReportsReady = (data: { fileName: string }) => {
      playNotificationSound()
      downloadFileFromApi(`/reports/export/zip/download/${data.fileName}`, data.fileName)

      toast.success('¡Boletines de notas listos!', {
        id: 'reports-mass-export',
        description: 'El paquete de boletines de notas (informativos) se ha descargado.',
        duration: 10000,
        action: {
          label: 'Descargar de nuevo',
          onClick: () =>
            downloadFileFromApi(`/reports/export/zip/download/${data.fileName}`, data.fileName),
        },
      })
    }

    socket.on('carnets-progress', handleCarnetsProgress)
    socket.on('carnets-failed', handleCarnetsFailed)
    socket.on('carnets-ready', handleCarnetsReady)

    socket.on('export-progress', handleTimetablesProgress)
    socket.on('export-failed', handleTimetablesFailed)
    socket.on('export-ready', handleTimetablesReady)

    socket.on('export-reports-ready', handleReportsReady)

    return () => {
      socket.off('carnets-progress', handleCarnetsProgress)
      socket.off('carnets-failed', handleCarnetsFailed)
      socket.off('carnets-ready', handleCarnetsReady)

      socket.off('export-progress', handleTimetablesProgress)
      socket.off('export-failed', handleTimetablesFailed)
      socket.off('export-ready', handleTimetablesReady)

      socket.off('export-reports-ready', handleReportsReady)
    }
  }, [socket, setCarnetsExporting, setTimetablesExporting])

  return null
}
