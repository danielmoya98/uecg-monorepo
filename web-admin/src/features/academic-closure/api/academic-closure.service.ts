import { api } from '@/shared/api/client';
import type {
  AnnualSheetResponse,
  CalculateAnnualAveragesPayload,
  RecordDecemberExamPayload,
  GeneratePromotionDictamenPayload,
  MigrateEnrollmentsPayload,
  MigrationResult,
} from '../types/academic-closure.types';

export const AcademicClosureService = {
  calculateAnnualAverages: async (payload: CalculateAnnualAveragesPayload) => {
    const response = await api.post(
      '/annual-closure/calculate-averages',
      payload
    );
    return response.data?.data || response.data;
  },

  recordDecemberExam: async (payload: RecordDecemberExamPayload) => {
    const response = await api.post('/annual-closure/december-exam', payload);
    return response.data?.data || response.data;
  },

  generatePromotionDictamen: async (
    payload: GeneratePromotionDictamenPayload
  ) => {
    const response = await api.post(
      '/annual-closure/promotion-dictamen',
      payload
    );
    return response.data?.data || response.data;
  },

  migrateEnrollments: async (
    payload: MigrateEnrollmentsPayload
  ): Promise<MigrationResult> => {
    const response = await api.post(
      '/annual-closure/migrate-enrollments',
      payload
    );
    return response.data?.data || response.data;
  },

  getAnnualSheet: async (classroomId: string): Promise<AnnualSheetResponse> => {
    const response = await api.get(`/annual-closure/sheet/${classroomId}`);
    return response.data?.data || response.data;
  },
};
