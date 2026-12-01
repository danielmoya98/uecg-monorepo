import { createFileRoute, redirect } from "@tanstack/react-router";
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute("/_authenticated/academic-closure")({
  beforeLoad: ({ context }) => {
    const canManageClosure =
      context.can("manage:all", "AnnualClosure") ||
      context.can("read:all", "AnnualClosure") ||
      context.can("manage:all", "AcademicYear");

    if (!canManageClosure) {
      notifyAccessDenied("Acceso denegado a Cierre de Gestión & Promoción");
      throw redirect({ to: "/dashboard" });
    }
  },
  gcTime: 0,
});
