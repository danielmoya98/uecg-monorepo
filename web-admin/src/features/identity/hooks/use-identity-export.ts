import { toast } from 'sonner'
import { IdentityService } from '../api/identity.service'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { logger } from '@/shared/utils/logger'

export const useIdentityExport = (currentYearId?: string) => {
  const isExporting = useExportsStore((state) => state.isCarnetsExporting)

  const handleMassExport = async (levelFilter: string, classroomFilter: string) => {
    if (!currentYearId) {
      toast.error('Error: No se ha seleccionado una gestión académica.')
      return
    }
    useExportsStore.getState().setCarnetsExporting(true)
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
      toast.error('Error al iniciar la exportación masiva', {
        id: 'carnets-mass-export',
      })
      useExportsStore.getState().setCarnetsExporting(false)
    }
  }

  return { isExporting, handleMassExport }
}
