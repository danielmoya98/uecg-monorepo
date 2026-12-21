import { api } from '@/shared/api/client'
import type { Holiday, HolidayPayload } from '../types/academic-years.types'

const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: T }
  return (b?.data !== undefined ? b.data : body) as T
}

export const HolidaysService = {
  getByAcademicYear: async (academicYearId: string): Promise<Holiday[]> => {
    const response = await api.get('/attendance/holidays', { params: { academicYearId } })
    const data = unwrap<Holiday[]>(response.data)
    return Array.isArray(data) ? data : []
  },

  create: async (payload: HolidayPayload): Promise<Holiday> => {
    const response = await api.post('/attendance/holidays', payload)
    return unwrap<Holiday>(response.data)
  },

  /** Uno repetido de una gestión anterior no se borra: deja de repetirse. */
  remove: async (id: string, academicYearId?: string): Promise<void> => {
    await api.delete(`/attendance/holidays/${id}`, { params: { academicYearId } })
  },
}
