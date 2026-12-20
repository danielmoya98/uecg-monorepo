import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { CheckCircle2, Clock, FolderX, Send } from "lucide-react";
import { FilterChips, PageHeader, PageHeaderButton, SwissSearchInput, SwissSelect, Tabs } from "@/shared/ui";
import { useBatchSelection } from "@/shared/hooks";
import { plural } from "@/shared/lib/batch";
import { setFoldersInBatch } from "@/features/enrollments/lib/batch-physical-folder";
import { useRudeProtection } from "../hooks/use-rude-protection";
import { useDataUpdatesData } from "../hooks/use-data-updates-data";
import { useDataUpdatesDrawers } from "../hooks/use-data-updates-drawers";
import { RequestUpdateDrawer } from "./request-update-drawer";
import { DiffUpdateDrawer } from "./diff-update-drawer";
import { DataUpdatesTable } from "./data-updates-table";
import { DataUpdatesBatchBar } from "./data-updates-batch-bar";
import { diffSignature, requestName } from "../lib/reviewed-requests";
import type { DataUpdateDiff, DataUpdateRequest } from "../types/data-updates.types";

const TAB_LABELS = { review: "En revisión", approved: "Aprobadas", folder: "Falta folder físico" };

export const DataUpdatesPage = () => {
  const { canReadRude, canManageRude } = useRudeProtection();
  const { list, tab, classrooms, counts, stats, filteredRequests, isLoading, isError, refetch } =
    useDataUpdatesData(canReadRude);
  const { isDrawerOpen, selectedRequest, openDiffDrawer, closeDiffDrawer } = useDataUpdatesDrawers();
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const queryClient = useQueryClient();

  // Acciones en lote. «Revisada» = sus cambios se abrieron en esta visita a la pantalla.
  const { can } = useRouteContext({ from: "/_authenticated" });
  const canMarkFolder = can("write:any", "Enrollment");
  const canApproveHere = canManageRude && tab === "review";
  const hasBatchActions = canApproveHere || canMarkFolder;
  const selection = useBatchSelection(filteredRequests);
  const [reviewed, setReviewed] = useState<ReadonlyMap<string, string>>(new Map());
  const markReviewed = useCallback((diff: DataUpdateDiff) => {
    setReviewed((prev) => new Map(prev).set(diff.id, diffSignature(diff)));
  }, []);

  const toggleFolder = (r: DataUpdateRequest) =>
    void setFoldersInBatch(
      [{ enrollmentId: r.enrollmentId, name: requestName(r), received: !!r.hasPhysicalFolder }],
      !r.hasPhysicalFolder,
      () => queryClient.invalidateQueries({ queryKey: ["data_updates_pending"] }),
    );

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300">
      <PageHeader
        trail={[{ label: TAB_LABELS[tab] }]}
        title="Actualizaciones RUDE"
        description="Fichas que los tutores corrigieron desde su celular. Nada cambia en la ficha del estudiante hasta que lo apruebes."
      >
        {canManageRude && (
          <PageHeaderButton variant="primary" icon={Send} onClick={() => setIsRequestOpen(true)}>
            Pedir actualización
          </PageHeaderButton>
        )}
      </PageHeader>

      <Tabs
        aria-label="Estado de las fichas"
        value={tab}
        onValueChange={(next) => {
          // Lo elegido en una pestaña no se arrastra a otra con acciones distintas.
          selection.clearSelection();
          list.set({ tab: next });
        }}
        items={[
          { value: "review", label: TAB_LABELS.review, icon: <Clock className="w-4 h-4" />, badge: counts.review },
          { value: "approved", label: TAB_LABELS.approved, icon: <CheckCircle2 className="w-4 h-4" />, badge: counts.approved },
          { value: "folder", label: TAB_LABELS.folder, icon: <FolderX className="w-4 h-4" />, badge: counts.folder },
        ]}
      />

      <div className="flex flex-col gap-3">
        <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar por estudiante, C.I. o RUDE..." />
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-3">
          <SwissSelect
            value={list.values.classroom}
            onChange={(classroom) => list.set({ classroom })}
            options={[{ id: "", label: "Todos los cursos" }, ...classrooms]}
            placeholder="Todos los cursos"
          />
        </div>
      </div>

      <FilterChips
        total={filteredRequests.length}
        entity={["ficha", "fichas"]}
        isFetching={isLoading}
        onClearAll={list.clear}
        chips={[
          list.q && { key: "q", label: "Búsqueda", value: list.q, onRemove: list.clearText },
          list.values.classroom && {
            key: "classroom",
            label: "Curso",
            value: classrooms.find((c) => c.id === list.values.classroom)?.label ?? "Otro curso",
            onRemove: () => list.set({ classroom: "" }),
          },
        ]}
      />

      {stats && (stats.approvedToday > 0 || stats.requirePhysical > 0) && (
        <p className="-mt-3 text-caption text-uecg-gray">
          {[
            stats.approvedToday > 0 && `Aprobadas hoy: ${stats.approvedToday}.`,
            stats.requirePhysical > 0 &&
              `${plural(stats.requirePhysical, "estudiante ya usó", "estudiantes ya usaron")} todos sus envíos digitales del año: el próximo cambio va en papel.`,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      )}

      <DataUpdatesTable
        tab={tab}
        requests={filteredRequests}
        sort={list.sort}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        onReview={canManageRude ? openDiffDrawer : undefined}
        onToggleFolder={canMarkFolder ? toggleFolder : undefined}
        filtered={list.isFiltered}
        onClearFilters={list.clear}
        selection={hasBatchActions ? selection : undefined}
        reviewed={reviewed}
      />

      {hasBatchActions && (
        <DataUpdatesBatchBar selection={selection} reviewed={reviewed} canApprove={canApproveHere} canMarkFolder={canMarkFolder} />
      )}

      <DiffUpdateDrawer
        isOpen={isDrawerOpen}
        onClose={closeDiffDrawer}
        request={selectedRequest}
        onSuccess={refetch}
        canManage={canManageRude}
        onReviewed={markReviewed}
      />

      {canManageRude && <RequestUpdateDrawer isOpen={isRequestOpen} onClose={() => setIsRequestOpen(false)} />}
    </div>
  );
};
export default DataUpdatesPage;
