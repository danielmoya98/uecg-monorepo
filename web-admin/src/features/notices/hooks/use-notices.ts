import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { NoticesService } from '../api/notices.service'
import type { NoticeAudience, NoticePayload } from '../types/notices.types'

export const errorMessage = (error: unknown, fallback: string) => {
  const err = error as {
    response?: { data?: { message?: string | string[]; error?: { message?: string | string[] } } }
  }
  const raw = err.response?.data?.error?.message ?? err.response?.data?.message ?? fallback
  return Array.isArray(raw) ? raw[0] : raw
}

export const useAudienceOptions = () =>
  useQuery({ queryKey: ['notice-audiences'], queryFn: NoticesService.getAudiences, staleTime: 60_000 })

export const useNoticeHistory = (page: number) =>
  useQuery({ queryKey: ['notice-history', page], queryFn: () => NoticesService.history(page) })

export const usePreviewAudience = () =>
  useMutation({
    mutationFn: (audience: NoticeAudience) => NoticesService.preview(audience),
    onError: (e) => toast.error(errorMessage(e, 'No se pudo calcular la audiencia')),
  })

export const useSendNotice = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: NoticePayload) => NoticesService.send(payload),
    onSuccess: (record) => {
      toast.success(`Aviso enviado a ${record.recipientsCount} personas`, {
        description: `Push entregado a ${record.pushSent} dispositivos.`,
      })
      queryClient.invalidateQueries({ queryKey: ['notice-history'] })
    },
    onError: (e) => toast.error(errorMessage(e, 'No se pudo enviar el aviso')),
  })
}
