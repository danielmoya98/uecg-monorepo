import { api } from '@/shared/api/client';
import type {
  DisciplinaryRecord,
  ParentCitation,
  CreateDisciplinaryRecordPayload,
  CreateParentCitationPayload,
  ResolveCitationPayload,
  DisciplinarySanctionStatus,
} from '../types/discipline.types';

export const DisciplineService = {
  // --- KÁRDEX DISCIPLINARIO ---
  getRecords: async (params?: {
    studentId?: string;
    faultType?: string;
  }): Promise<DisciplinaryRecord[]> => {
    const response = await api.get('/discipline/records', { params });
    const data = response.data;
    return Array.isArray(data) ? data : data?.data || [];
  },

  createRecord: async (
    payload: CreateDisciplinaryRecordPayload
  ): Promise<DisciplinaryRecord> => {
    const response = await api.post('/discipline/records', payload);
    const data = response.data;
    return data?.data || data;
  },

  updateSanctionStatus: async (
    id: string,
    sanctionStatus: DisciplinarySanctionStatus
  ): Promise<DisciplinaryRecord> => {
    const response = await api.patch(`/discipline/records/${id}/sanction`, {
      sanctionStatus,
    });
    const data = response.data;
    return data?.data || data;
  },

  // --- CITACIONES A PADRES ---
  getCitations: async (params?: {
    studentId?: string;
    status?: string;
  }): Promise<ParentCitation[]> => {
    const response = await api.get('/discipline/citations', { params });
    const data = response.data;
    return Array.isArray(data) ? data : data?.data || [];
  },

  createCitation: async (
    payload: CreateParentCitationPayload
  ): Promise<ParentCitation> => {
    const response = await api.post('/discipline/citations', payload);
    const data = response.data;
    return data?.data || data;
  },

  resolveCitation: async (
    id: string,
    payload: ResolveCitationPayload
  ): Promise<ParentCitation> => {
    const response = await api.patch(
      `/discipline/citations/${id}/resolve`,
      payload
    );
    const data = response.data;
    return data?.data || data;
  },
};
