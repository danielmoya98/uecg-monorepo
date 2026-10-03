import { api } from '@/shared/api/client';
import type {
  VerifyScanResponse,
  RecordDeparturePayload,
  HallwayCheckResponse,
  DeparturesHistoryResponse,
} from '../types/departures.types';

export const DeparturesService = {
  verifyScan: async (qrToken: string): Promise<VerifyScanResponse> => {
    const response = await api.post('/departures/verify-scan', { qrToken });
    return response.data.data !== undefined ? response.data.data : response.data;
  },

  recordDeparture: async (payload: RecordDeparturePayload) => {
    const response = await api.post('/departures/record', payload);
    return response.data.data !== undefined ? response.data.data : response.data;
  },

  checkHallway: async (
    qrToken: string,
    hasHallwayPass?: boolean,
    reason?: string,
  ): Promise<HallwayCheckResponse> => {
    const response = await api.post('/departures/hallway-check', {
      qrToken,
      hasHallwayPass,
      reason,
    });
    return response.data.data !== undefined ? response.data.data : response.data;
  },

  getHistory: async (params?: {
    classroomId?: string;
    date?: string;
    page?: number;
    limit?: number;
  }): Promise<DeparturesHistoryResponse> => {
    const response = await api.get('/departures/history', { params });
    return response.data.data !== undefined ? response.data.data : response.data;
  },

  toggleAutonomousDeparture: async (
    studentId: string,
    allowsAutonomousDeparture: boolean,
  ) => {
    const response = await api.patch(
      `/departures/students/${studentId}/autonomous-departure`,
      { allowsAutonomousDeparture },
    );
    return response.data.data !== undefined ? response.data.data : response.data;
  },
};
