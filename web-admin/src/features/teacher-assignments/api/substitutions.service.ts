import { api } from '@/shared/api/client';
import type {
  TeacherSubstitution,
  CreateSubstitutionPayload,
  QuerySubstitutionsParams,
} from '../types/substitutions.types';

export const TeacherSubstitutionsService = {
  getAll: async (params?: QuerySubstitutionsParams): Promise<TeacherSubstitution[]> => {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.teacherId) query.append('teacherId', params.teacherId);
    if (params?.classroomId) query.append('classroomId', params.classroomId);

    const qs = query.toString();
    const endpoint = `/teacher-substitutions${qs ? `?${qs}` : ''}`;
    const response = await api.get(endpoint);
    return response.data;
  },

  create: async (data: CreateSubstitutionPayload): Promise<TeacherSubstitution> => {
    const response = await api.post('/teacher-substitutions', data);
    return response.data;
  },

  cancel: async (id: string): Promise<TeacherSubstitution> => {
    const response = await api.patch(`/teacher-substitutions/${id}/cancel`);
    return response.data;
  },
};
