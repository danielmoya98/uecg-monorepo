import { createLazyFileRoute } from "@tanstack/react-router";
import { DisciplinePage } from "@/features/discipline";

export const Route = createLazyFileRoute("/_authenticated/discipline")({
  component: DisciplinePage,
});
