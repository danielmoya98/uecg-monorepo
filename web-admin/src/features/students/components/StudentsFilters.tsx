import { SwissSearchInput, SwissSelect } from "@/shared/ui";
import { classroomLabel } from "@/features/discipline/lib/classroom-label";
import { FOLDER_OPTIONS, GENDER_OPTIONS, levelLabel, SHIFT_OPTIONS, STATUS_OPTIONS } from "../lib/student-filter-options";

export interface StudentFilterValues {
  level: string;
  classroom: string;
  shift: string;
  status: string;
  gender: string;
  folder: string;
}

interface StudentsFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  values: StudentFilterValues;
  onChange: (patch: Partial<StudentFilterValues>) => void;
  allowedLevels: string[];
  /** Solo lo que muestra el selector de curso. */
  availableClassrooms: Array<{ id: string; level: string; grade: string; section: string }>;
  viewMode: "table" | "grid";
  onViewModeChange: (mode: "table" | "grid") => void;
}

export default function StudentsFilters({
  searchTerm,
  onSearchChange,
  values,
  onChange,
  allowedLevels,
  availableClassrooms,
  viewMode,
  onViewModeChange,
}: StudentsFiltersProps) {
  const levelOptions = [
    { id: "", label: "Todos los niveles" },
    ...allowedLevels.map((lvl) => ({ id: lvl, label: levelLabel(lvl) })),
  ];
  const classroomOptions = [
    { id: "", label: "Todos los cursos" },
    ...availableClassrooms.map((c) => ({ id: c.id, label: classroomLabel(c) })),
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Buscador Suizo con Toggle Table / Grid */}
      <SwissSearchInput
        value={searchTerm}
        onChange={onSearchChange}
        placeholder="BUSCAR ESTUDIANTE..."
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        showViewToggle={true}
      />

      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
        {/* Cambiar de nivel o turno quita el curso elegido: podría no pertenecerle. */}
        <SwissSelect
          value={values.level}
          onChange={(level) => onChange({ level, classroom: "" })}
          options={levelOptions}
          placeholder="Todos los niveles"
        />
        <SwissSelect
          value={values.classroom}
          onChange={(classroom) => onChange({ classroom })}
          options={classroomOptions}
          placeholder="Todos los cursos"
        />
        <SwissSelect
          value={values.shift}
          onChange={(shift) => onChange({ shift, classroom: "" })}
          options={SHIFT_OPTIONS}
          placeholder="Todos los turnos"
        />
        <SwissSelect
          value={values.status}
          onChange={(status) => onChange({ status })}
          options={STATUS_OPTIONS}
          placeholder="Todos los estados"
        />
        <SwissSelect
          value={values.gender}
          onChange={(gender) => onChange({ gender })}
          options={GENDER_OPTIONS}
          placeholder="Todos los géneros"
        />
        <SwissSelect
          value={values.folder}
          onChange={(folder) => onChange({ folder })}
          options={FOLDER_OPTIONS}
          placeholder="Con o sin folder"
        />
      </div>
    </div>
  );
}
