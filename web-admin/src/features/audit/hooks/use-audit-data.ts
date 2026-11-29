import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AuditService } from "../api/audit.service";
import { useDebounce } from "@/shared/hooks/use-debounce";
import type { AuditFilters, AuditLog, AuditMeta } from "../types/audit.types";
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'

export const useAuditData = () => {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 500);
  const [filters, setFilters] = useState<AuditFilters>({});

  const { data: queryResponse, isLoading, isFetching } = useQuery({
    queryKey: ["system-audit-logs", page, debouncedSearch, filters],
    queryFn: () => AuditService.getLogs(page, 10, debouncedSearch, filters),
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

  // Resetea a la primera página cuando cambie la búsqueda o un filtro
  useResetOnChange([debouncedSearch, filters], () => setPage(1));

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
    page,
    setPage,
    searchTerm,
    setSearchTerm,
    filters,
    setFilters,
    filterOptions,
  };
};
