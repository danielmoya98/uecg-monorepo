import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/shared/ui/page-header";

interface AuditHeaderProps {
  isFetching?: boolean;
}

export const AuditHeader = ({ isFetching = false }: AuditHeaderProps) => (
  <PageHeader
    title="Auditoría"
    description="Quién hizo qué y cuándo: cambios de datos, ingresos al sistema y avisos de seguridad."
  >
    {isFetching && (
      <div className="flex items-center gap-2 bg-gray-100 border border-uecg-line px-3.5 py-2 text-uecg-gray text-micro font-bold uppercase tracking-widest shadow-inner">
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-uecg-blue" />
        <span>Cargando registros…</span>
      </div>
    )}
  </PageHeader>
);
