import { FileSpreadsheet, Plus } from "lucide-react";
import { PageHeader, PageHeaderLink } from "@/shared/ui/page-header";
import { Spinner } from '@/shared/ui'

interface StudentsHeaderProps {
  currentYearName?: string;
  canCreateStudent: boolean;
  isLoaded: boolean;
  isFetching: boolean;
  isPending: boolean;
}

export const StudentsHeader = ({
  canCreateStudent,
  isLoaded,
  isFetching,
  isPending,
}: StudentsHeaderProps) => {
  return (
    <div className="relative w-full">
      {(isFetching || isPending) && (
        <div className="absolute top-0 right-0 flex items-center gap-2 text-uecg-blue text-micro font-bold uppercase tracking-widest bg-blue-50 px-3 py-1.5 animate-pulse rounded-sm z-20 border border-blue-100 shadow-sm">
          <Spinner size="sm" label="" /> Actualizando...
        </div>
      )}

      <PageHeader
        title="Población Escolar"
        description="Estudiantes inscritos, sus fichas RUDE y su historial."
      >
        {canCreateStudent && isLoaded && (
          <PageHeaderLink to="/students/import" variant="secondary" icon={FileSpreadsheet}>
            Importar desde Excel
          </PageHeaderLink>
        )}
        {canCreateStudent && isLoaded && (
          <PageHeaderLink to="/enrollments/new" icon={Plus} hotkey="N">
            Registrar alumno
          </PageHeaderLink>
        )}
      </PageHeader>
    </div>
  );
};
export default StudentsHeader;
