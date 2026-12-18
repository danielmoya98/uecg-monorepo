import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useUrlFilters } from "@/shared/hooks/use-url-filters";
import { matchesWords } from "@/shared/lib/search";
import { DataUpdatesService } from "../api/data-updates.service";
import type { DataUpdateRequest } from "../types/data-updates.types";

/** Solo búsqueda, que vive en la URL. */
const NO_FILTERS = {};

export const useDataUpdatesData = (canReadRude: boolean) => {
  const list = useUrlFilters(NO_FILTERS);

  const {
    data: rawResponse,
    isLoading,
    refetch,
  } = useQuery<DataUpdateRequest[]>({
    queryKey: ["data_updates_pending"],
    queryFn: DataUpdatesService.getPending,
    enabled: canReadRude,
    staleTime: 15000, // 15 segundos stale para coincidir con la sincronización automática
  });

  const { data: stats, isLoading: isStatsLoading } = useQuery({
    // Prefijo compartido: se refresca al invalidar ["data_updates_pending"].
    queryKey: ["data_updates_pending", "stats"],
    queryFn: DataUpdatesService.getStats,
    enabled: canReadRude,
    staleTime: 15000,
  });

  const pendingRequests = useMemo(() => {
    return Array.isArray(rawResponse) ? rawResponse : [];
  }, [rawResponse]);

  const filteredRequests = useMemo(() => {
    if (!list.q) return pendingRequests;
    return pendingRequests.filter((req) => {
      const student = req?.enrollment?.student;
      if (!student) return false;
      return matchesWords(
        `${student.names || ""} ${student.lastNamePaterno || ""} ${student.lastNameMaterno || ""} ${student.ci || ""}`,
        list.q,
      );
    });
  }, [pendingRequests, list.q]);

  return {
    list,
    pendingRequests,
    stats,
    isStatsLoading,
    filteredRequests,
    isLoading,
    refetch,
  };
};
