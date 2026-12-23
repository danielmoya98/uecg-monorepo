import { api } from '@/shared/api/client'
import type { ObservationKind, StudentObservations } from '../types/student-observations.types'

interface Content {
  kind: ObservationKind
  text: string
}

export const StudentObservationsService = {
  list: async (enrollmentId: string) => (await api.get(`/student-observations/${enrollmentId}`)).data as StudentObservations,
  create: async (enrollmentId: string, data: Content & { subjectId?: string }) =>
    void (await api.post(`/student-observations/${enrollmentId}`, data)),
  update: async (id: string, data: Content) => void (await api.patch(`/student-observations/${id}`, data)),
  remove: async (id: string) => void (await api.delete(`/student-observations/${id}`)),
}
