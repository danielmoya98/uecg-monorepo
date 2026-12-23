import { api } from '@/shared/api/client'
import type { AssignmentAgenda, CreateAgendaItem, HomeworkRoster, OnlineHomework } from '../types/agenda.types'

export const AgendaService = {
  list: async (assignmentId: string) => (await api.get(`/agenda/assignments/${assignmentId}`)).data as AssignmentAgenda,
  create: async (assignmentId: string, data: CreateAgendaItem) => void (await api.post(`/agenda/assignments/${assignmentId}`, data)),
  remove: async (id: string) => void (await api.delete(`/agenda/${id}`)),

  homework: async (assignmentId: string) => (await api.get(`/homework/assignments/${assignmentId}`)).data as OnlineHomework[],
  submissions: async (homeworkId: string) => (await api.get(`/homework/${homeworkId}/submissions`)).data as HomeworkRoster,
  sendFeedback: async (submissionId: string, feedback: string) =>
    void (await api.post(`/homework/submissions/${submissionId}/feedback`, { feedback })),
  document: async (submissionId: string): Promise<Blob> =>
    (await api.get(`/homework/submissions/${submissionId}/document`, { responseType: 'blob' })).data,
  removeDocument: async (submissionId: string) => void (await api.delete(`/homework/submissions/${submissionId}/document`)),
}
