import { DateField, SwissSearchInput, SwissSelect } from "@/shared/ui";
import { ENROLLMENT_TYPES } from "../lib/enrollment-types";

interface EnrollmentsFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  filterType: string;
  onFilterTypeChange: (value: string) => void;
  from: string;
  to: string;
  onDatesChange: (patch: { from?: string; to?: string }) => void;
  viewMode: "table" | "grid";
  onViewModeChange: (mode: "table" | "grid") => void;
}

export default function EnrollmentsFilters({
  searchTerm,
  onSearchChange,
  filterType,
  onFilterTypeChange,
  from,
  to,
  onDatesChange,
  viewMode,
  onViewModeChange,
}: EnrollmentsFiltersProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* Buscador Suizo con Toggle Table / Grid */}
      <SwissSearchInput
        value={searchTerm}
        onChange={onSearchChange}
        placeholder="BUSCAR ESTUDIANTE POR NOMBRE O CI..."
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        showViewToggle={true}
      />

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
        <SwissSelect
          value={filterType}
          onChange={onFilterTypeChange}
          options={ENROLLMENT_TYPES}
          placeholder="Todas las solicitudes"
          className="min-w-[240px]"
        />
        <label className="flex items-center gap-2 text-caption font-bold text-uecg-gray">
          Desde
          <DateField
            value={from}
            max={to || undefined}
            onChange={(e) => onDatesChange({ from: e.target.value })}
            wrapperClassName="w-44"
          />
        </label>
        <label className="flex items-center gap-2 text-caption font-bold text-uecg-gray">
          Hasta
          <DateField
            value={to}
            min={from || undefined}
            onChange={(e) => onDatesChange({ to: e.target.value })}
            wrapperClassName="w-44"
          />
        </label>
      </div>
    </div>
  );
}
