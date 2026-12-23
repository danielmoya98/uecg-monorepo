import { api } from '@/shared/api/client'
import type { WhatsappDrafts, WhatsappTarget, WhatsappTemplate } from '../types/whatsapp-messages.types'

export const WhatsappMessagesService = {
  drafts: async ({ studentId, citationId, meetingId }: WhatsappTarget) =>
    (await api.get(`/whatsapp-messages/students/${studentId}`, { params: { citationId, meetingId } })).data as WhatsappDrafts,
  templates: async () => (await api.get('/whatsapp-messages/templates')).data as WhatsappTemplate[],
  update: async (kind: string, body: string) => {
    await api.patch(`/whatsapp-messages/templates/${kind}`, { body })
  },
}
