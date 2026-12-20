import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { WebsiteService } from '../api/website.service'
import type { WebsiteSectionKey, WebsiteSections } from '../types/website.types'
import { apiErrorMessage } from '@/shared/api/api-error'

export const WEBSITE_QUERY_KEY = ['website-admin'] as const

export const useWebsite = () => useQuery({ queryKey: WEBSITE_QUERY_KEY, queryFn: WebsiteService.get })

export const useSaveWebsiteSection = <K extends WebsiteSectionKey>(key: K) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: WebsiteSections[K]) => WebsiteService.save(key, data),
    onSuccess: () => {
      toast.success('Cambios publicados', { description: 'La landing los muestra al recargarla.' })
      queryClient.invalidateQueries({ queryKey: WEBSITE_QUERY_KEY })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudieron guardar los cambios')),
  })
}

export const useResetWebsiteSection = (key: WebsiteSectionKey) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => WebsiteService.reset(key),
    onSuccess: () => {
      toast.success('Sección restablecida al contenido provisional')
      queryClient.invalidateQueries({ queryKey: WEBSITE_QUERY_KEY })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo restablecer la sección')),
  })
}

export const useUploadWebsitePhoto = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: WebsiteService.uploadPhoto,
    onSuccess: () => {
      toast.success('Foto subida', { description: 'Ya puedes elegirla en cualquier sección.' })
      return queryClient.invalidateQueries({ queryKey: WEBSITE_QUERY_KEY })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo subir la foto')),
  })
}

export const useDeleteWebsitePhoto = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: WebsiteService.deletePhoto,
    onSuccess: () => {
      toast.success('Foto eliminada')
      return queryClient.invalidateQueries({ queryKey: WEBSITE_QUERY_KEY })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo eliminar la foto')),
  })
}
