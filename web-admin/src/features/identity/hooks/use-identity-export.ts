import { toast } from 'sonner'
import { IdentityService } from '../api/identity.service'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { failLot, queueLot } from '@/shared/lib/downloads'
import { apiErrorMessage } from '@/shared/api/api-error'
import { logger } from '@/shared/utils/logger'

export const useIdentityExport = (currentYearId?: string) => {
  const isExporting = useExportsStore((state) => state.isCarnetsExporting)

  const handleMassExport = async (levelFilter: string, classroomFilter: string) => {
    if (!currentYearId) {
      toast.error('Error: No se ha seleccionado una gestión académica.')
      return
    }
    useExportsStore.getState().setCarnetsExporting(true)
    queueLot('carnets', () => void handleMassExport(levelFilter, classroomFilter))
    toast.loading('Iniciando generación de carnets...', {
      id: 'carnets-mass-export',
      description: 'Los PDFs con QRs únicos se procesarán en segundo plano.',
    })

    try {
      await IdentityService.exportMassive(currentYearId, {
        level: levelFilter || undefined,
        classroomId: classroomFilter || undefined,
      })
    } catch (error) {
      logger.error('Error al solicitar exportación masiva:', error)
      const message = apiErrorMessage(error, 'No se pudo iniciar el lote de carnets.')
      failLot('carnets', message)
      toast.error(message, { id: 'carnets-mass-export', description: undefined })
      useExportsStore.getState().setCarnetsExporting(false)
    }
  }

  return { isExporting, handleMassExport }
}
