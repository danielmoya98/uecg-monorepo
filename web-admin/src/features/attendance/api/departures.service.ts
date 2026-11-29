import { api } from '@/shared/api/client';
import type {
  VerifyScanResponse,
  RecordDeparturePayload,
  HallwayCheckResponse,
  DepartureRow,
  PagedResult,
  PorteriaSummary,
  DayPasses,
  HallwayCheckRow,
} from '../types/departures.types';

/** Lista paginada `{ success, data: [...], meta: { total, page, totalPages } }`. */
function paged<T>(body: { data?: unknown; meta?: Record<string, unknown> }): PagedResult<T> {
  const items = Array.isArray(body?.data) ? (body.data as T[]) : [];
  const meta = body?.meta ?? {};
  return {
    items,
    total: Number(meta.total ?? items.length),
    page: Number(meta.page ?? 1),
    totalPages: Number(meta.totalPages ?? 1),
  };
}

const unwrap = <T,>(body: { data?: unknown }): T => (body?.data !== undefined ? body.data : body) as T;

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
  }): Promise<PagedResult<DepartureRow>> => {
    const response = await api.get('/departures/history', { params });
    return paged<DepartureRow>(response.data);
  },

  getSummary: async (date?: string): Promise<PorteriaSummary> => {
    const response = await api.get('/departures/summary', { params: { date } });
    return unwrap<PorteriaSummary>(response.data);
  },

  getDayPasses: async (date?: string): Promise<DayPasses> => {
    const response = await api.get('/departures/passes', { params: { date } });
    return unwrap<DayPasses>(response.data);
  },

  cancelPass: async (id: string, reason?: string): Promise<void> => {
    await api.patch(`/departures/passes/${id}/cancel`, reason ? { reason } : {});
  },

  getHallwayChecks: async (params: {
    date?: string;
    page?: number;
    limit?: number;
    withoutPass?: boolean;
  }): Promise<PagedResult<HallwayCheckRow>> => {
    const response = await api.get('/departures/hallway-checks', {
      params: { ...params, withoutPass: params.withoutPass ? 'true' : undefined },
    });
    return paged<HallwayCheckRow>(response.data);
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
