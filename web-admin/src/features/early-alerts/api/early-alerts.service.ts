import { api } from '@/shared/api/client'
import type { AlertRules, EarlyAlertsResponse, TeacherRiskResponse } from '../types/early-alerts.types'

export const EarlyAlertsService = {
  list: async () => (await api.get('/early-alerts')).data as EarlyAlertsResponse,
  /** Solo las materias que dicta (o suple hoy) el docente. */
  mine: async () => (await api.get('/early-alerts/mine')).data as TeacherRiskResponse,
  updateRules: async (rules: AlertRules) => (await api.put('/early-alerts/rules', rules)).data as AlertRules,
  addFollowUp: async (enrollmentId: string, note: string) =>
    (await api.post(`/early-alerts/${enrollmentId}/follow-ups`, { note })).data as { id: string },
}
