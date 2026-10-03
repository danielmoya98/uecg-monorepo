import { Terminal, RefreshCw } from "lucide-react";
import { PageHeader } from "@/shared/ui/page-header";

interface AuditHeaderProps {
  isFetching?: boolean;
}

export const AuditHeader = ({ isFetching = false }: AuditHeaderProps) => (
  <PageHeader
    breadcrumbs={[
      { label: 'SISTEMA' },
      { label: 'SEGURIDAD', href: '/audit' },
      { label: 'AUDITORÍA GLOBAL', icon: Terminal },
    ]}
    title="Auditoría Global"
    description="Registro inmutable de transacciones, mutaciones de datos y eventos de seguridad."
  >
    {isFetching && (
      <div className="flex items-center gap-2 bg-gray-100 border border-uecg-line px-3.5 py-2 text-uecg-gray text-[10px] font-bold uppercase tracking-widest shadow-inner">
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-uecg-blue" />
        <span>Sincronizando logs...</span>
      </div>
    )}
  </PageHeader>
);
