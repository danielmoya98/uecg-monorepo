import { createFileRoute, redirect } from "@tanstack/react-router";
import { notifyAccessDenied } from '@/shared/lib/access-denied'
import { listSearch } from '@/shared/lib/url-filters'

export const Route = createFileRoute("/_authenticated/audit")({
  // 🛡️ Guardia de Seguridad ABAC síncrono del enrutador centralizado
  beforeLoad: ({ context }) => {
    const canReadAudit = context.can("read:all", "Audit");

    if (!canReadAudit) {
      notifyAccessDenied("Acceso denegado a la Auditoría del Sistema");
      throw redirect({ to: "/dashboard" });
    }
  },
  validateSearch: listSearch('category', 'userId', 'role', 'method', 'result', 'changes', 'from', 'to'),
  gcTime: 0,
});
