import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarSeasonsService } from '../api/calendar-seasons.service'
import type { CalendarSeasonPayload, SeasonNotice } from '../types/academic-years.types'
import { apiErrorMessage } from '@/shared/api/api-error'

export const errorMessage = (error: unknown, fallback: string) => {
  const err = error as { response?: { data?: { message?: string | string[]; error?: { message?: string } } } }
  const msg = apiErrorMessage(err, fallback)
  return typeof msg === 'string' ? msg : msg[0]
}

/** La API pide un motivo cuando el cambio toca días que ya pasaron. */
export const isReasonRequired = (error: unknown) => /indica el motivo/i.test(errorMessage(error, ''))

export const CURRENT_SEASONS_KEY = ['calendar-seasons', 'current'] as const

export const useCurrentSeasons = () =>
  useQuery({
    queryKey: CURRENT_SEASONS_KEY,
    queryFn: CalendarSeasonsService.current,
    staleTime: 5 * 60_000,
  })

export const useCalendarSeasonsData = (academicYearId?: string, enabled = false) => {
  const queryClient = useQueryClient()
  const on = !!academicYearId && enabled
  const listKey = ['calendar-seasons', academicYearId]
  const historyKey = ['calendar-seasons', academicYearId, 'history']
  const summaryKey = ['calendar-seasons', academicYearId, 'summary']

  const list = useQuery({ queryKey: listKey, queryFn: () => CalendarSeasonsService.list(academicYearId!), enabled: on })
  const history = useQuery({ queryKey: historyKey, queryFn: () => CalendarSeasonsService.history(academicYearId!), enabled: on })
  const summary = useQuery({ queryKey: summaryKey, queryFn: () => CalendarSeasonsService.summary(academicYearId!), enabled: on })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['calendar-seasons'] })
  const onError = (fallback: string) => (e: unknown) => {
    if (!isReasonRequired(e)) toast.error(errorMessage(e, fallback))
  }

  const save = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: CalendarSeasonPayload }) =>
      id ? CalendarSeasonsService.update(id, payload) : CalendarSeasonsService.create(payload),
    onSuccess: (_d, v) => {
      toast.success(v.id ? 'Temporada actualizada' : 'Temporada registrada')
      refresh()
    },
    onError: onError('No se pudo guardar la temporada'),
  })

  const remove = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => CalendarSeasonsService.remove(id, reason),
    onSuccess: () => {
      toast.success('Temporada eliminada')
      refresh()
    },
    onError: onError('No se pudo eliminar la temporada'),
  })

  const notify = useMutation({
    mutationFn: ({ id, notice }: { id: string; notice: SeasonNotice }) => CalendarSeasonsService.notify(id, notice),
    onSuccess: (r) => {
      toast.success(`Aviso enviado a ${r.recipientsCount} personas (${r.pushSent} con notificación al celular)`)
      refresh()
    },
    onError: onError('No se pudo enviar el aviso'),
  })

  return {
    seasons: list.data ?? [],
    isLoading: list.isLoading,
    history: history.data ?? [],
    isLoadingHistory: history.isLoading,
    summary: summary.data,
    isLoadingSummary: summary.isLoading,
    saveSeason: save.mutateAsync,
    isSaving: save.isPending,
    removeSeason: remove.mutateAsync,
    isRemoving: remove.isPending,
    notifySeason: notify.mutateAsync,
    isNotifying: notify.isPending,
  }
}
