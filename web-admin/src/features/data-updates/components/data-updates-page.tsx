import { FilterChips } from "@/shared/ui";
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
      />

      <DiffUpdateDrawer
        isOpen={isDrawerOpen}
        onClose={closeDiffDrawer}
        request={selectedRequest}
        onSuccess={refetch}
        canManage={canManageRude}
      />
    </div>
  );
};
export default DataUpdatesPage;
