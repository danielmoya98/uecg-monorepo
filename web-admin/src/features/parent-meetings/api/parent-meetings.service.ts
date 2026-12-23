import { api } from '@/shared/api/client'
import type { ParentMeetingDetail, ParentMeetingList, ParentMeetingPayload } from '../types/parent-meetings.types'

export const ParentMeetingsService = {
  list: async () => (await api.get('/parent-meetings')).data as ParentMeetingList,
  detail: async (id: string) => (await api.get(`/parent-meetings/${id}`)).data as ParentMeetingDetail,
  create: async (payload: ParentMeetingPayload) => (await api.post('/parent-meetings', payload)).data as { id: string },
  cancel: async (id: string) => {
    await api.patch(`/parent-meetings/${id}/cancel`)
  },
  setAttendance: async (id: string, guardianId: string, attended: boolean) => {
    await api.patch(`/parent-meetings/${id}/attendance`, { guardianId, attended })
  },
}
