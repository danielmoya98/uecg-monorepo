import { api } from '@/shared/api/client'
import type { AlertRules, EarlyAlertsResponse } from '../types/early-alerts.types'

export const EarlyAlertsService = {
  list: async () => (await api.get('/early-alerts')).data as EarlyAlertsResponse,
  updateRules: async (rules: AlertRules) => (await api.put('/early-alerts/rules', rules)).data as AlertRules,
  addFollowUp: async (enrollmentId: string, note: string) =>
    (await api.post(`/early-alerts/${enrollmentId}/follow-ups`, { note })).data as { id: string },
}
