import { createFileRoute, redirect } from "@tanstack/react-router";
import { notifyAccessDenied } from '@/shared/lib/access-denied'

export const Route = createFileRoute("/_authenticated/discipline")({
  beforeLoad: ({ context }) => {
    const canReadDiscipline =
      context.can("read:all", "Discipline") ||
      context.can("manage:all", "Discipline") ||
      context.can("read:own", "Discipline");

    if (!canReadDiscipline) {
      notifyAccessDenied("Acceso denegado a Regencia & Disciplina");
      throw redirect({ to: "/dashboard" });
    }
  },
  gcTime: 0,
});
