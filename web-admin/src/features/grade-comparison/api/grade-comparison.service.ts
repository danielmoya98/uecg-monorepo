import { api } from '@/shared/api/client'
import type { GradeComparison } from '../types/grade-comparison.types'

export const GradeComparisonService = {
  compare: async (academicYearId: string) =>
    (await api.get('/grade-comparison', { params: { academicYearId } })).data as GradeComparison,
}
