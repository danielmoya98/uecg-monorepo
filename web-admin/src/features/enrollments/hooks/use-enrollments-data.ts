import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { EnrollmentsService } from "../api/enrollments.service";
import { useUrlFilters } from "@/shared/hooks/use-url-filters";
import type { EnrollmentRow } from "../types/enrollments.types";

interface RawEnrollment {
  id: string;
  student?: {
    names: string;
    lastNamePaterno: string;
    lastNameMaterno?: string;
    ci?: string;
    rudeCode?: string;
  };
  enrollmentType?: string;
  date?: string;
  createdAt: string;
  status: string;
  academicYear?: { year: number; status: string };
  receivedDocuments?: { physicalFolder?: boolean } | null;
  classroom?: {
    grade: string;
    section: string;
  };
}

/** Filtros de la bandeja de inscripciones (viven en la URL). */
const ENROLLMENT_FILTERS = { type: "TODOS", from: "", to: "" };

export const useEnrollmentsData = (canReadEnrollments: boolean) => {
  const list = useUrlFilters(ENROLLMENT_FILTERS);
  const { page, q, values } = list;
  const sort = list.sort.value;

  const {
    data: result,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["enrollments_pending", page, q, values, sort],
    queryFn: () => EnrollmentsService.getPending(page, q, values.type, values.from, values.to, sort),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    enabled: canReadEnrollments,
  });

  const rawEnrollments = (Array.isArray(result) ? result : result?.data || []) as RawEnrollment[];

  const enrollments: EnrollmentRow[] =
    rawEnrollments.map((e: RawEnrollment): EnrollmentRow => ({
      id: e.id,
      studentName: `${e.student?.lastNamePaterno || ""} ${e.student?.lastNameMaterno || ""} ${e.student?.names || ""}`.trim(),
      ci: e.student?.ci || "Sin CI",
      type: e.enrollmentType || "NUEVO",
      date: new Date(e.date || e.createdAt).toLocaleDateString(),
      status: e.status,
      rudeCode: e.student?.rudeCode,
      hasPhysicalFolder: !!e.receivedDocuments?.physicalFolder,
      // La cola de revisión es de todas las gestiones: se indica a cuál pertenece cada inscripción.
      classroom: `${e.classroom ? `${e.classroom.grade} "${e.classroom.section}"` : "Sin asignar"}${e.academicYear ? ` · ${e.academicYear.year}` : ""}`,
    })) || [];

  // NestJS metadata is sometimes flat or in result.meta. We handle it safely
  const meta = result?.meta || { total: enrollments.length, totalPages: 1 };

  return {
    list,
    enrollments,
    meta,
    isPending,
    isFetching,
    refetch,
  };
};
