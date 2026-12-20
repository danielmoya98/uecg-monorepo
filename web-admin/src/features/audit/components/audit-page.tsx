import { FilterChips, ListEmptyState } from '@/shared/ui'
import { dayLabel } from '@/shared/lib/bolivia-day'
import { METHODS, RESULTS } from '../lib/audit-filter-options'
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
    isPlaceholderData,
    list,
    filters,
    filterOptions,
  } = useAuditData();
  const { values, page, setPage } = list;

  const [isExporting, setIsExporting] = useState(false);

  // Exporta hasta 500 eventos con los filtros y la búsqueda vigentes.
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const result = await AuditService.getLogs(1, 500, list.q, filters);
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
      filtered={list.isFiltered}
      onClearFilters={list.clear}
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
          searchTerm={list.text}
          onSearchChange={list.setText}
          filters={values}
          onFiltersChange={list.set}
          options={filterOptions}
          onExport={handleExport}
          isExporting={isExporting}
        />

        {/* La tabla se refresca sola cada 15 s: «Buscando…» solo al cambiar de filtro. */}
        <FilterChips
          total={meta.total}
          entity={['evento', 'eventos']}
          isFetching={isPlaceholderData}
          onClearAll={list.clear}
          chips={[
            list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
            values.category && { key: 'category', label: 'Categoría', value: values.category, onRemove: () => list.set({ category: '' }) },
            values.userId && {
              key: 'userId',
              label: 'Persona',
              value: filterOptions?.actors.find((a) => a.id === values.userId)?.label ?? 'Elegida',
              onRemove: () => list.set({ userId: '' }),
            },
            values.role && { key: 'role', label: 'Rol', value: values.role.replace(/_/g, ' '), onRemove: () => list.set({ role: '' }) },
            values.method && {
              key: 'method',
              label: 'Método',
              value: METHODS.find((m) => m.id === values.method)?.label ?? values.method,
              onRemove: () => list.set({ method: '' }),
            },
            values.result && {
              key: 'result',
              label: 'Resultado',
              value: RESULTS.find((r) => r.id === values.result)?.label ?? values.result,
              onRemove: () => list.set({ result: '' }),
            },
            values.changes && { key: 'changes', label: 'Cambios', value: 'Solo con cambios de datos', onRemove: () => list.set({ changes: '' }) },
            values.from && { key: 'from', label: 'Desde', value: dayLabel(values.from), onRemove: () => list.set({ from: '' }) },
            values.to && { key: 'to', label: 'Hasta', value: dayLabel(values.to), onRemove: () => list.set({ to: '' }) },
          ]}
        />

        {/* Tabla presentacional pura con skeletons suizos y a11y */}
        <AuditTable sort={list.sort} emptyState={emptyState} logs={logs} isLoading={isLoading} />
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
