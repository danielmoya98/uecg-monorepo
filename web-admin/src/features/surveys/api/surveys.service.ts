import { api } from '@/shared/api/client'
import type { SurveyList, SurveyPayload } from '../types/surveys.types'

export const SurveysService = {
  list: async () => (await api.get('/surveys')).data as SurveyList,
  create: async (payload: SurveyPayload) => (await api.post('/surveys', payload)).data as { id: string },
  close: async (id: string) => {
    await api.patch(`/surveys/${id}/close`)
  },
}
