import { useQuery } from "@tanstack/react-query";
import { AuditService } from "../api/audit.service";
import { useUrlFilters } from "@/shared/hooks/use-url-filters";
import { dayEnd, dayStart } from "@/shared/lib/bolivia-day";
import type { AuditFilters, AuditLog, AuditMeta } from "../types/audit.types";

/** Filtros de Auditoría (viven en la URL). */
const AUDIT_FILTERS = { category: "", userId: "", role: "", method: "", result: "", changes: "", from: "", to: "" };

export const useAuditData = () => {
  const list = useUrlFilters(AUDIT_FILTERS);
  const { page, q, values } = list;
  const sort = list.sort.value;
  // En la URL las fechas son días; la API recibe el inicio y el fin de cada día.
  const filters: AuditFilters = {
    ...values,
    result: values.result as AuditFilters["result"],
    from: values.from && dayStart(values.from),
    to: values.to && dayEnd(values.to),
  };

  const { data: queryResponse, isLoading, isFetching, isPlaceholderData } = useQuery({
    queryKey: ["system-audit-logs", page, q, filters, sort],
    queryFn: () => AuditService.getLogs(page, 10, q, filters, sort),
    refetchInterval: 15000, // Refresca en vivo cada 15 seg
    placeholderData: (previousData) => previousData, // Mantiene los datos anteriores al cambiar de página/búsqueda
  });

  // Normalización extractora defensiva ante respuestas de NestJS
  const logs: AuditLog[] = Array.isArray(queryResponse?.data)
    ? queryResponse.data
    : (Array.isArray(queryResponse) ? queryResponse : []);

  const meta: AuditMeta = queryResponse?.meta || {
    total: logs.length,
    totalPages: 1,
  };

  const { data: filterOptions } = useQuery({
    queryKey: ["system-audit-filter-options"],
    queryFn: AuditService.getFilterOptions,
    staleTime: 60_000,
  });

  return {
    logs,
    meta,
    isLoading,
    isFetching,
    isPlaceholderData,
    list,
    filters,
    filterOptions,
  };
};
