import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/discipline")({
  beforeLoad: ({ context }) => {
    const canReadDiscipline =
      context.can("read:all", "Discipline") ||
      context.can("manage:all", "Discipline") ||
      context.can("read:own", "Discipline");

    if (!canReadDiscipline) {
      toast.error("Acceso denegado a Regencia & Disciplina");
      throw redirect({ to: "/dashboard" });
    }
  },
  gcTime: 0,
});
