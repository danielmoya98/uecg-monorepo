import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { offerUndo } from '@/shared/lib/optimistic'
import { SchoolEventsService } from '../api/school-events.service'
import type { SchoolEvent } from '../types/academic-years.types'

export const useSchoolEvents = (academicYearId?: string) => {
  const queryClient = useQueryClient()
  const { data, isLoading, isError } = useQuery({
    queryKey: ['school-events', academicYearId],
    queryFn: () => SchoolEventsService.list(academicYearId!),
    enabled: !!academicYearId,
  })
  // El recordatorio de Configuración muestra lo de mañana.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['school-events'] }),
      queryClient.invalidateQueries({ queryKey: ['eventReminder'] }),
    ])

  const create = useMutation({
    mutationFn: SchoolEventsService.create,
    onSuccess: () => {
      toast.success('Evento anotado')
      void refresh()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo anotar el evento')),
  })

  // Quitar un evento no avisa a nadie: sin confirmación y con «Deshacer» (DECISIONES_UX §2.2).
  const remove = useMutation({
    mutationFn: (event: SchoolEvent) => SchoolEventsService.remove(event.id),
    onSuccess: (_d, e) => {
      void refresh()
      offerUndo({
        message: `Evento «${e.name}» eliminado`,
        undo: () =>
          SchoolEventsService.create({
            academicYearId: e.academicYearId,
            name: e.name,
            date: e.date.slice(0, 10),
            time: e.time ?? undefined,
            audience: e.audience,
          }).then(refresh),
        undoneMessage: `Evento «${e.name}» restaurado`,
      })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo eliminar el evento')),
  })

  return {
    events: data ?? [],
    isLoading,
    isError,
    createEvent: create.mutate,
    isCreating: create.isPending,
    removeEvent: remove.mutate,
    isRemoving: remove.isPending,
  }
}
