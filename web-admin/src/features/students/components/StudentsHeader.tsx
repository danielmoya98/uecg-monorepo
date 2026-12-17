import { GraduationCap, FileSpreadsheet, Plus } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useHotkey } from "@/shared/hooks/use-hotkey";
import { PageHeader } from "@/shared/ui/page-header";
import { SwissKbd } from "@/shared/ui/swiss-kbd";
import { Spinner } from '@/shared/ui'

interface StudentsHeaderProps {
  currentYearName?: string;
  canCreateStudent: boolean;
  isLoaded: boolean;
  isFetching: boolean;
  isPending: boolean;
}

export const StudentsHeader = ({
  currentYearName,
  canCreateStudent,
  isLoaded,
  isFetching,
  isPending,
}: StudentsHeaderProps) => {
  const navigate = useNavigate();
  // N = Registrar alumno (la tecla que muestra el botón).
  useHotkey("n", () => void navigate({ to: "/enrollments/new" }), { enabled: canCreateStudent && isLoaded });
  return (
    <div className="relative w-full">
      {(isFetching || isPending) && (
        <div className="absolute top-0 right-0 flex items-center gap-2 text-uecg-blue text-micro font-bold uppercase tracking-widest bg-blue-50 px-3 py-1.5 animate-pulse rounded-sm z-20 border border-blue-100 shadow-sm">
          <Spinner size="sm" label="" /> Actualizando...
        </div>
      )}

      <PageHeader
        breadcrumbs={[
          { label: 'ADMINISTRACIÓN' },
          { label: currentYearName ? `GESTIÓN ${currentYearName}` : 'GESTIÓN ACADÉMICA', href: '/academic-years' },
          { label: 'POBLACIÓN ESTUDIANTIL', icon: GraduationCap },
        ]}
        title="Población Escolar"
        description="Administración integral de estudiantes, expedientes RUDE y boletines de notas (informativos)."
      >
        {/* Botón para Migración por Curso (Excel) */}
        {canCreateStudent && isLoaded && (
          <Link
            to="/students/import"
            className="px-6 py-4 font-black uppercase tracking-widest text-caption flex items-center gap-3 shadow-sm transition-all cursor-pointer outline-none bg-white border border-uecg-line text-uecg-dark hover:bg-gray-50 select-none"
          >
            <FileSpreadsheet className="w-4 h-4" /> Migración Excel
          </Link>
        )}

        {/* Botón para Nueva Inscripción Manual */}
        {canCreateStudent && isLoaded && (
          <Link
            to="/enrollments/new"
            className="px-6 py-4 font-black uppercase tracking-widest text-caption flex items-center gap-3 shadow-sm transition-all cursor-pointer outline-none bg-uecg-dark text-white hover:bg-uecg-blue border-none select-none"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Alumno</span>
            <SwissKbd tone="inverse" className="ml-1 opacity-80">N</SwissKbd>
          </Link>
        )}
      </PageHeader>
    </div>
  );
};
export default StudentsHeader;
