import { api } from '@/shared/api/client'
import type { AssignmentAgenda, CreateAgendaItem } from '../types/agenda.types'

export const AgendaService = {
  list: async (assignmentId: string) => (await api.get(`/agenda/assignments/${assignmentId}`)).data as AssignmentAgenda,
  create: async (assignmentId: string, data: CreateAgendaItem) => void (await api.post(`/agenda/assignments/${assignmentId}`, data)),
  remove: async (id: string) => void (await api.delete(`/agenda/${id}`)),
}
