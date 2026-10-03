import { api } from '@/shared/api/client'
import type {
  StudentGradeRowData,
  UpsertGradePayload,
  BulkGradesPayload,
  ChangeRequest,
  ChangeRequestPayload,
  ContinuousAssessmentItem,
  ContinuousAssessmentScore,
  CreateContinuousItemPayload,
  RecordContinuousScoresPayload,
  ContinuousSummaryResponse,
  GradeSubmissionExtension,
  CreateGradeExtensionPayload,
  PreSieMatrixResponse,
  AssessmentDimension,
} from '../types/grades.types'

export const GradesService = {
  getGradesByAssignment: async (
    assignmentId: string,
    trimesterId: string,
  ): Promise<StudentGradeRowData[]> => {
    const response = await api.get(`/grades/assignment/${assignmentId}/trimester/${trimesterId}`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  upsertGrade: async (payload: UpsertGradePayload): Promise<unknown> => {
    const response = await api.put('/grades', payload)
    return response.data
  },

  updateBulkGrades: async (payload: BulkGradesPayload): Promise<{ message: string }> => {
    const response = await api.patch('/grades/bulk', payload)
    return response.data
  },

  createChangeRequest: async (payload: ChangeRequestPayload): Promise<unknown> => {
    const response = await api.post('/grades/change-requests', payload)
    return response.data
  },

  getPendingRequests: async (): Promise<ChangeRequest[]> => {
    const response = await api.get('/grades/change-requests/pending')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  resolveChangeRequest: async (
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ): Promise<unknown> => {
    const response = await api.patch(`/grades/change-requests/${requestId}/resolve`, {
      status,
      rejectionReason,
    })
    return response.data
  },

  // === EVALUACIÓN CONTINUA (CUADERNO PEDAGÓGICO) ===
  getContinuousItems: async (
    teacherAssignmentId: string,
    trimesterId: string,
    dimension?: AssessmentDimension,
  ): Promise<ContinuousAssessmentItem[]> => {
    const params: Record<string, string> = { teacherAssignmentId, trimesterId }
    if (dimension) params.dimension = dimension
    const response = await api.get('/grades/continuous-assessment/items', { params })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  createContinuousItem: async (
    payload: CreateContinuousItemPayload,
  ): Promise<ContinuousAssessmentItem> => {
    const response = await api.post('/grades/continuous-assessment/items', payload)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  deleteContinuousItem: async (itemId: string): Promise<void> => {
    await api.delete(`/grades/continuous-assessment/items/${itemId}`)
  },

  getItemScores: async (itemId: string): Promise<ContinuousAssessmentScore[]> => {
    const response = await api.get(`/grades/continuous-assessment/items/${itemId}/scores`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  recordItemScores: async (
    itemId: string,
    payload: RecordContinuousScoresPayload,
  ): Promise<void> => {
    await api.post(`/grades/continuous-assessment/items/${itemId}/scores`, payload)
  },

  syncContinuousToTrimester: async (
    teacherAssignmentId: string,
    trimesterId: string,
  ): Promise<{ message: string; updatedCount: number }> => {
    const response = await api.post('/grades/continuous-assessment/sync-to-trimester', {
      teacherAssignmentId,
      trimesterId,
    })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getContinuousSummary: async (
    teacherAssignmentId: string,
    trimesterId: string,
  ): Promise<ContinuousSummaryResponse> => {
    const response = await api.get('/grades/continuous-assessment/summary', {
      params: { teacherAssignmentId, trimesterId },
    })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  // === PRÓRROGAS INDIVIDUALES (EXTENSIONS) ===
  getExtensions: async (params?: {
    teacherId?: string
    trimesterId?: string
    status?: string
  }): Promise<GradeSubmissionExtension[]> => {
    const response = await api.get('/grades/extensions', { params })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  createExtension: async (
    payload: CreateGradeExtensionPayload,
  ): Promise<GradeSubmissionExtension> => {
    const response = await api.post('/grades/extensions', payload)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  revokeExtension: async (id: string): Promise<void> => {
    await api.patch(`/grades/extensions/${id}/revoke`)
  },

  checkActiveExtension: async (params: {
    teacherId?: string
    teacherAssignmentId?: string
    trimesterId: string
  }): Promise<{ hasActiveExtension: boolean; extension?: GradeSubmissionExtension }> => {
    const response = await api.get('/grades/extensions/check-active', { params })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  // === MATRIZ ESPEJO PRE-SIE ===
  getPreSieMatrix: async (
    classroomId: string,
    trimesterId: string,
  ): Promise<PreSieMatrixResponse> => {
    const response = await api.get(`/grades/pre-sie/classrooms/${classroomId}/trimesters/${trimesterId}`)
    return response.data.data !== undefined ? response.data.data : response.data
  },
}

