import { api } from '@/shared/api/client';
import type {
  DisciplinaryRecord,
  ParentCitation,
  CreateDisciplinaryRecordPayload,
  CreateParentCitationPayload,
  ResolveCitationPayload,
  DisciplinarySanctionStatus,
} from '../types/discipline.types';

// El API puede devolver un arreglo, { items }, { data } o { data: { items } }
function extractList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[]
  const p = payload as { items?: unknown; data?: unknown } | null | undefined
  if (Array.isArray(p?.items)) return p.items as T[]
  if (Array.isArray(p?.data)) return p.data as T[]
  const inner = p?.data as { items?: unknown } | undefined
  return Array.isArray(inner?.items) ? (inner.items as T[]) : []
}

export const DisciplineService = {
  // --- KÁRDEX DISCIPLINARIO ---
  getRecords: async (params?: {
    studentId?: string;
    faultType?: string;
    limit?: number;
  }): Promise<DisciplinaryRecord[]> => {
    const response = await api.get('/discipline/records', { params });
    const data = response.data;
    return extractList(data);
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
    limit?: number;
  }): Promise<ParentCitation[]> => {
    const response = await api.get('/discipline/citations', { params });
    const data = response.data;
    return extractList(data);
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
