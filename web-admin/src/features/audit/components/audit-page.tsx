import { ListEmptyState } from '@/shared/ui'
import { useState } from "react";
import { toast } from "sonner";
import { useAuditData } from "../hooks/use-audit-data";
import { AuditService } from "../api/audit.service";
import { exportAuditCsv } from "../utils/export-audit-csv";
import { AuditHeader } from "./audit-header";
import { AuditToolbar } from "./audit-toolbar";
import { AuditTable } from "./audit-table";
import AuditPagination from "./audit-pagination";

export const AuditPage = () => {
  const {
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
  } = useAuditData();

  const [isExporting, setIsExporting] = useState(false);

  // Exporta hasta 500 eventos con los filtros y la búsqueda vigentes.
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const result = await AuditService.getLogs(1, 500, searchTerm, filters);
      if (!result.data.length) {
        toast.info("No hay eventos para exportar con los filtros actuales.");
        return;
      }
      exportAuditCsv(result.data);
      toast.success(`Se exportaron ${result.data.length} eventos.`);
    } catch {
      toast.error("No se pudo exportar la auditoría.");
    } finally {
      setIsExporting(false);
    }
  };

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» si el registro está vacío.
  const emptyState = (
    <ListEmptyState
      entity="eventos"
      filtered={searchTerm.trim() !== '' || Object.values(filters).some((v) => v !== undefined && v !== '')}
      onClearFilters={() => {
        setSearchTerm('')
        setFilters({})
      }}
      noDataDescription="Las acciones del personal quedarán registradas aquí."
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full min-h-[calc(100vh-140px)] justify-between relative animate-in fade-in duration-300">
      <div className="flex flex-col gap-6 w-full">
        {/* Cabecera corporativa con indicador de sincronización activa */}
        <AuditHeader isFetching={isFetching} />

        {/* Barra de herramientas con buscador debounced */}
        <AuditToolbar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onResetPage={() => setPage(1)}
          filters={filters}
          onFiltersChange={setFilters}
          options={filterOptions}
          onExport={handleExport}
          isExporting={isExporting}
        />

        {/* Tabla presentacional pura con skeletons suizos y a11y */}
        <AuditTable emptyState={emptyState} logs={logs} isLoading={isLoading} />
      </div>

      {/* Navegación y paginación semántica WCAG 2.1 */}
      <AuditPagination
        page={page}
        totalPages={meta.totalPages}
        totalItems={meta.total}
        onPageChange={setPage}
      />
    </div>
  );
};
