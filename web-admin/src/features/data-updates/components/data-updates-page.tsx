import { useCallback, useState } from "react";
import { useRouteContext } from "@tanstack/react-router";
import { FilterChips } from "@/shared/ui";
import { useBatchSelection } from "@/shared/hooks";
// Hooks
import { useRudeProtection } from "../hooks/use-rude-protection";
import { useDataUpdatesData } from "../hooks/use-data-updates-data";
import { useDataUpdatesDrawers } from "../hooks/use-data-updates-drawers";

// Componentes
import { DataUpdatesHeader } from "./data-updates-header";
import { BroadcastCommandCenter } from "./broadcast-command-center";
import { DiffUpdateDrawer } from "./diff-update-drawer";
import { DataUpdatesKPIs } from "./data-updates-kpis";
import { DataUpdatesToolbar } from "./data-updates-toolbar";
import { DataUpdatesTable } from "./data-updates-table";
import { DataUpdatesBatchBar } from "./data-updates-batch-bar";
import { diffSignature } from "../lib/reviewed-requests";
import type { DataUpdateDiff } from "../types/data-updates.types";

export const DataUpdatesPage = () => {
  // 1. Escudo ABAC y Seguridad
  const { canReadRude, canManageRude } = useRudeProtection();

  // 2. Datos y Filtros
  const {
    list,
    pendingRequests,
    filteredRequests,
    stats,
    isStatsLoading,
    isLoading,
    refetch,
  } = useDataUpdatesData(canReadRude);

  // 3. Modales
  const { isDrawerOpen, selectedRequest, openDiffDrawer, closeDiffDrawer } = useDataUpdatesDrawers();

  // 3b. Acciones en lote. «Revisada» = sus cambios se abrieron en esta visita a la pantalla.
  const { can } = useRouteContext({ from: "/_authenticated" });
  const canMarkFolder = can("write:any", "Enrollment");
  const hasBatchActions = canManageRude || canMarkFolder;
  const selection = useBatchSelection(filteredRequests);
  const [reviewed, setReviewed] = useState<ReadonlyMap<string, string>>(new Map());
  const markReviewed = useCallback((diff: DataUpdateDiff) => {
    setReviewed((prev) => new Map(prev).set(diff.id, diffSignature(diff)));
  }, []);

  // 4. Renderizado Orquestado con Skeletons Suizos
  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300">
      <DataUpdatesHeader />


      {/* Solo los que pueden escribir ven el panel para pedir actualizaciones (Push/WhatsApp) */}
      {canManageRude && <BroadcastCommandCenter />}

      <DataUpdatesKPIs
        pendingCount={pendingRequests.length}
        approvedToday={stats?.approvedToday}
        requirePhysical={stats?.requirePhysical}
        isLoading={isLoading}
        isStatsLoading={isStatsLoading}
      />

      <DataUpdatesToolbar searchTerm={list.text} onSearchChange={list.setText} onRefresh={refetch} />

      <FilterChips
        total={filteredRequests.length}
        entity={["solicitud", "solicitudes"]}
        isFetching={isLoading}
        onClearAll={list.clear}
        chips={[list.q && { key: "q", label: "Búsqueda", value: list.q, onRemove: list.clearText }]}
      />

      <DataUpdatesTable
        requests={filteredRequests}
        isLoading={isLoading}
        onAudit={openDiffDrawer}
        canManage={canManageRude}
        filtered={list.isFiltered}
        selection={hasBatchActions ? selection : undefined}
        reviewed={reviewed}
      />

      {hasBatchActions && (
        <DataUpdatesBatchBar
          selection={selection}
          reviewed={reviewed}
          canApprove={canManageRude}
          canMarkFolder={canMarkFolder}
        />
      )}

      <DiffUpdateDrawer
        isOpen={isDrawerOpen}
        onClose={closeDiffDrawer}
        request={selectedRequest}
        onSuccess={refetch}
        canManage={canManageRude}
        onReviewed={markReviewed}
      />
    </div>
  );
};
export default DataUpdatesPage;
