import { api } from '@/shared/api/client'

export interface IndicatorCounts {
  enrolled: number
  transferred: number
  withdrawn: number
  dropped: number
  current: number
  approved: number
  failed: number
  pending: number
}
export interface GradeIndicators {
  level: string
  grade: string
  courses: number
  male: IndicatorCounts
  female: IndicatorCounts
}
export interface DistrictIndicators {
  year: number
  closed: boolean
  institution: { name: string; rueCode: string; district: string } | null
  director: string | null
  /** Inscripciones en trámite: todavía no son matrícula. */
  inReview: number
  grades: GradeIndicators[]
}

export const DistrictIndicatorsService = {
  get: async (academicYearId: string): Promise<DistrictIndicators> => {
    const { data } = await api.get('/district-indicators', { params: { academicYearId } })
    return data.data ?? data
  },
}
