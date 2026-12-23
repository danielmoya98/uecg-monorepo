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
    payload: CreateParentCitationPayload,
    document?: File | null
  ): Promise<ParentCitation> => {
    let body: CreateParentCitationPayload | FormData = payload;
    if (document) {
      body = new FormData();
      for (const [key, value] of Object.entries(payload)) if (value !== undefined) body.append(key, value);
      body.append('file', document);
    }
    const response = await api.post('/discipline/citations', body, document ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined);
    const data = response.data;
    return data?.data || data;
  },

  getCitationDocument: async (id: string): Promise<Blob> =>
    (await api.get(`/discipline/citations/${id}/document`, { responseType: 'blob' })).data,

  removeCitationDocument: async (id: string) => {
    await api.delete(`/discipline/citations/${id}/document`);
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
