import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useUrlFilters } from "@/shared/hooks/use-url-filters";
import { sortRows } from "@/shared/lib/table-sort";
import { matchesWords } from "@/shared/lib/search";
import { classroomCode, classroomLabel } from "@/features/discipline/lib/classroom-label";
import { DataUpdatesService } from "../api/data-updates.service";
import { missingFolder, REQUEST_TABS, type RequestTab } from "../lib/request-tabs";
import type { DataUpdateRequest } from "../types/data-updates.types";

const FILTERS = { tab: "review", classroom: "" };
const STICKY = ["tab"] as const;
const SORT_KEYS = {
  student: (r: DataUpdateRequest) => {
    const s = r.enrollment?.student;
    return `${s?.lastNamePaterno ?? ""} ${s?.lastNameMaterno ?? ""} ${s?.names ?? ""}`.trim();
  },
  course: (r: DataUpdateRequest) => {
    const c = r.enrollment?.classroom;
    return c && `${c.level} ${classroomCode(c)}`;
  },
  date: (r: DataUpdateRequest) => r.reviewedAt ?? r.createdAt,
};
const NONE: DataUpdateRequest[] = [];

export const useDataUpdatesData = (canReadRude: boolean) => {
  // Pestaña, curso y búsqueda viven en la URL.
  const list = useUrlFilters(FILTERS, STICKY);
  const tab: RequestTab = REQUEST_TABS.find((t) => t === list.values.tab) ?? "review";

  const pendingQuery = useQuery<DataUpdateRequest[]>({
    queryKey: ["data_updates_pending"],
    queryFn: DataUpdatesService.getPending,
    enabled: canReadRude,
    staleTime: 15000, // 15 segundos stale para coincidir con la sincronización automática
  });
  // Prefijo compartido: se refrescan al invalidar ["data_updates_pending"].
  const approvedQuery = useQuery<DataUpdateRequest[]>({
    queryKey: ["data_updates_pending", "approved"],
    queryFn: DataUpdatesService.getApproved,
    enabled: canReadRude,
    staleTime: 15000,
  });
  const { data: stats } = useQuery({
    queryKey: ["data_updates_pending", "stats"],
    queryFn: DataUpdatesService.getStats,
    enabled: canReadRude,
    staleTime: 15000,
  });

  const byTab = useMemo<Record<RequestTab, DataUpdateRequest[]>>(() => {
    const review = Array.isArray(pendingQuery.data) ? pendingQuery.data : NONE;
    const approved = Array.isArray(approvedQuery.data) ? approvedQuery.data : NONE;
    return { review, approved, folder: missingFolder([...review, ...approved]) };
  }, [pendingQuery.data, approvedQuery.data]);

  const classrooms = useMemo(() => {
    const found = new Map<string, string>();
    for (const r of [...byTab.review, ...byTab.approved]) {
      const c = r.enrollment?.classroom;
      if (c) found.set(c.id, classroomLabel(c));
    }
    return [...found].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [byTab]);

  const requests = byTab[tab];
  const classroom = list.values.classroom;
  const sort = list.sort.value;
  const filteredRequests = useMemo(
    () =>
      sortRows(requests.filter((req) => {
        const s = req.enrollment?.student;
        return (
          (!classroom || req.enrollment?.classroom?.id === classroom) &&
          (!list.q ||
            matchesWords(
              `${s?.names || ""} ${s?.lastNamePaterno || ""} ${s?.lastNameMaterno || ""} ${s?.ci || ""} ${s?.rudeCode || ""}`,
              list.q,
            ))
        );
      }), sort, SORT_KEYS),
    [requests, classroom, list.q, sort],
  );

  return {
    list,
    tab,
    classrooms,
    counts: { review: byTab.review.length, approved: byTab.approved.length, folder: byTab.folder.length },
    stats,
    filteredRequests,
    isLoading: tab === "review" ? pendingQuery.isLoading : pendingQuery.isLoading || approvedQuery.isLoading,
    isError: tab === "review" ? pendingQuery.isError : pendingQuery.isError || approvedQuery.isError,
    refetch: () => Promise.all([pendingQuery.refetch(), approvedQuery.refetch()]),
  };
};
