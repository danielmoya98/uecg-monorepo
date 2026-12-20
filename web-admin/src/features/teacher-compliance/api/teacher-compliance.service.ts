import { api } from '@/shared/api/client'
import type { TeacherComplianceResponse } from '../types/teacher-compliance.types'

export const TeacherComplianceService = {
  list: async () => (await api.get('/teacher-compliance')).data as TeacherComplianceResponse,
}
