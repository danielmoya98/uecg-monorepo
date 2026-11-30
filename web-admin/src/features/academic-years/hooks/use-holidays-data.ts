import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { HolidaysService } from '../api/holidays.service'
import type { HolidayPayload } from '../types/academic-years.types'
import { apiErrorMessage } from '@/shared/api/api-error'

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

  const removeMutation = useMutation({
    mutationFn: (id: string) => HolidaysService.remove(id),
    onSuccess: () => {
      toast.success('Feriado eliminado')
      queryClient.invalidateQueries({ queryKey: key })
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
