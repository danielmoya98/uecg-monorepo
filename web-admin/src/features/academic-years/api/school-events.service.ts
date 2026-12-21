import { api } from '@/shared/api/client'
import type { SchoolEvent, SchoolEventPayload } from '../types/academic-years.types'

export const SchoolEventsService = {
  list: async (academicYearId: string): Promise<SchoolEvent[]> =>
    (await api.get('/school-events', { params: { academicYearId } })).data,
  create: async (payload: SchoolEventPayload): Promise<SchoolEvent> => (await api.post('/school-events', payload)).data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`/school-events/${id}`)
  },
}
