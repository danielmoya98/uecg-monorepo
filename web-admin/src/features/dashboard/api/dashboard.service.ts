import { api } from "@/shared/api/client";
import type { RootStats, GlobalStats, TeacherDay, TeacherStats, TeacherYearSummary, SecretaryStats, RegencyStats } from "../types/dashboard.types";

export const DashboardService = {
  getRootStats: async (): Promise<RootStats> => {
    const response = await api.get<RootStats>("/dashboard/root");
    return response.data;
  },

  getGlobalStats: async (): Promise<GlobalStats> => {
    const response = await api.get<GlobalStats>("/dashboard/global");
    return response.data;
  },

  getTeacherStats: async (): Promise<TeacherStats> => {
    const response = await api.get<TeacherStats>("/dashboard/teacher");
    return response.data;
  },

  /** Clases de hoy y pendientes del docente. */
  getTeacherDay: async (): Promise<TeacherDay> => (await api.get<TeacherDay>("/dashboard/teacher/day")).data,

  /** Resultado de una gestión para el docente (por defecto, la última cerrada). */
  getTeacherYearSummary: async (academicYearId?: string): Promise<TeacherYearSummary | null> => {
    const response = await api.get<TeacherYearSummary | null>("/dashboard/teacher/summary", {
      params: academicYearId ? { academicYearId } : undefined,
    });
    return response.data || null;
  },

  /** Panel de secretaría de la gestión indicada (o la activa / la última en planificación). */
  getSecretaryStats: async (academicYearId?: string): Promise<SecretaryStats | null> => {
    const response = await api.get<SecretaryStats | null>("/dashboard/secretary", {
      params: academicYearId ? { academicYearId } : undefined,
    });
    return response.data || null;
  },

  getRegencyStats: async (): Promise<RegencyStats | null> => {
    const response = await api.get<RegencyStats | null>("/dashboard/regency");
    return response.data || null;
  },
};
