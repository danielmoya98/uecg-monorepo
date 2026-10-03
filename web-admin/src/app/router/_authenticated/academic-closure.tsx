import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/academic-closure")({
  beforeLoad: ({ context }) => {
    const canManageClosure =
      context.can("manage:all", "AnnualClosure") ||
      context.can("read:all", "AnnualClosure") ||
      context.can("manage:all", "AcademicYear");

    if (!canManageClosure) {
      toast.error("Acceso denegado a Cierre de Gestión & Promoción");
      throw redirect({ to: "/dashboard" });
    }
  },
  gcTime: 0,
});
