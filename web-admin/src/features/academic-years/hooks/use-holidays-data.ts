import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { HolidaysService } from '../api/holidays.service'
import type { Holiday, HolidayPayload } from '../types/academic-years.types'
import { apiErrorMessage } from '@/shared/api/api-error'
import { offerUndo } from '@/shared/lib/optimistic'

const errorMessage = (error: unknown, fallback: string) => {
  const err = error as { response?: { data?: { message?: string | string[]; error?: { message?: string } } } }
  const msg = apiErrorMessage(err, fallback)
  return typeof msg === 'string' ? msg : msg[0]
}

export const useHolidaysData = (academicYearId?: string, enabled = false) => {
  const queryClient = useQueryClient()
  const key = ['holidays', academicYearId]

  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => HolidaysService.getByAcademicYear(academicYearId!),
    enabled: !!academicYearId && enabled,
  })

  const createMutation = useMutation({
    mutationFn: (payload: HolidayPayload) => HolidaysService.create(payload),
    onSuccess: () => {
      toast.success('Feriado registrado')
      queryClient.invalidateQueries({ queryKey: key })
    },
    onError: (e) => toast.error(errorMessage(e, 'No se pudo registrar el feriado')),
  })

  // Borrar un feriado no avisa a nadie: sin confirmación y con «Deshacer», que lo vuelve a
  // crear con los mismos datos (DECISIONES_UX §2.2).
  const removeMutation = useMutation({
    mutationFn: (holiday: Holiday) => HolidaysService.remove(holiday.id),
    onSuccess: (_d, h) => {
      queryClient.invalidateQueries({ queryKey: key })
      offerUndo({
        message: `Feriado «${h.name}» eliminado`,
        undo: () =>
          HolidaysService.create({
            name: h.name,
            date: h.date.slice(0, 10),
            academicYearId: h.academicYearId ?? academicYearId,
            isRecurring: h.isRecurring,
          }).then(() => queryClient.invalidateQueries({ queryKey: key })),
        undoneMessage: `Feriado «${h.name}» restaurado`,
      })
    },
    onError: (e) => toast.error(errorMessage(e, 'No se pudo eliminar el feriado')),
  })

  return {
    holidays: data ?? [],
    isLoading,
    createHoliday: createMutation.mutate,
    isCreating: createMutation.isPending,
    removeHoliday: removeMutation.mutate,
    isRemoving: removeMutation.isPending,
  }
}
