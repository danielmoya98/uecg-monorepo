import { createFileRoute, redirect } from "@tanstack/react-router";
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute("/_authenticated/audit")({
  // 🛡️ Guardia de Seguridad ABAC síncrono del enrutador centralizado
  beforeLoad: ({ context }) => {
    const canReadAudit = context.can("read:all", "Audit");

    if (!canReadAudit) {
      notifyAccessDenied("Acceso denegado a la Auditoría del Sistema");
      throw redirect({ to: "/dashboard" });
    }
  },
  gcTime: 0,
});
