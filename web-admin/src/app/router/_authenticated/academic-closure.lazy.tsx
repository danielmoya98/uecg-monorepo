import { createLazyFileRoute } from "@tanstack/react-router";
import { AcademicClosurePage } from "@/features/academic-closure";

export const Route = createLazyFileRoute("/_authenticated/academic-closure")({
  component: AcademicClosurePage,
});
