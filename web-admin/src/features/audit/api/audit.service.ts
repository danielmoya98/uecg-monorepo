import { api } from "@/shared/api/client";
import type { AuditFilterOptions, AuditFilters, AuditResponse } from "../types/audit.types";

export const AuditService = {
  /**
   * Obtiene los logs de auditoría paginados y filtrados del backend.
   */
  getLogs: async (
    page: number,
    limit: number = 10,
    search?: string,
    filters: AuditFilters = {},
    sort?: string,
  ): Promise<AuditResponse> => {
    // Solo se envían los filtros con valor (la API rechaza parámetros vacíos inválidos)
    const params: Record<string, string | number> = { page, limit };
    if (search) params.search = search;
    if (sort) params.sort = sort;
    for (const [key, value] of Object.entries(filters)) {
      if (value) params[key] = value;
    }

    const response = await api.get("/audit", { params });

    // Desempaquetado seguro para protegernos de cambios estructurales en el backend
    const result = response.data.data !== undefined ? response.data.data : response.data;
    return result as AuditResponse;
  },

  getFilterOptions: async (): Promise<AuditFilterOptions> => {
    const response = await api.get("/audit/filters");
    return response.data as AuditFilterOptions;
  },
};
