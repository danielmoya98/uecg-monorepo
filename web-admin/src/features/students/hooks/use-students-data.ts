import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { EnrollmentsService } from "@/features/enrollments/api/enrollments.service";
import { ClassroomsService } from "@/features/classrooms/api/classrooms.service";
import { useUrlFilters } from "@/shared/hooks/use-url-filters";
import type { RawEnrollment, StudentRow } from "../types/student-row";

/** Filtros de Población escolar (viven en la URL). */
const STUDENT_FILTERS = { level: "", classroom: "", shift: "", status: "TODOS", gender: "", folder: "" };

export const useStudentsData = () => {
  const list = useUrlFilters(STUDENT_FILTERS);
  const { page, q, values: filters } = list;
  const sort = list.sort.value;

  // 1. Obtener la gestión académica activa
  const { data: currentYear } = useWorkingYear();

  const academicYearId = currentYear?.id;

  // 2. Obtener cursos del año académico activo para filtros
  const { data: classroomsResponse } = useQuery({
    queryKey: ["classrooms_for_filters", academicYearId],
    queryFn: () => ClassroomsService.getAll(1, 200, "", academicYearId, undefined, undefined, undefined, true),
    enabled: !!academicYearId,
    staleTime: 5 * 60 * 1000,
  });

  const classrooms = useMemo(() => classroomsResponse?.data ?? [], [classroomsResponse]);

  // Niveles únicos (ej: SECUNDARIA, PRIMARIA, INICIAL)
  const allowedLevels = useMemo(() => {
    const levels = classrooms.map((c) => c.level);
    return Array.from(new Set(levels)).filter(Boolean);
  }, [classrooms]);

  // Aulas del nivel y turno elegidos
  const availableClassrooms = useMemo(
    () =>
      classrooms.filter(
        (c) => (!filters.level || c.level === filters.level) && (!filters.shift || c.shift === filters.shift),
      ),
    [classrooms, filters.level, filters.shift],
  );

  // 3. Obtener lista de estudiantes inscritos (Población Escolar)
  const {
    data: enrollmentsResult,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: [
      "students_population",
      page,
      q,
      filters,
      academicYearId,
      sort,
    ],
    queryFn: () =>
      EnrollmentsService.getAll({
        page,
        limit: 10,
        search: q,
        academicYearId,
        sort,
        status: filters.status,
        level: filters.level,
        classroomId: filters.classroom,
        shift: filters.shift,
        gender: filters.gender,
        physicalFolder: filters.folder && String(filters.folder === "delivered"),
      }),
    placeholderData: keepPreviousData,
    enabled: !!academicYearId,
    staleTime: 30 * 1000,
  });

  const rawEnrollments = useMemo(() => enrollmentsResult?.data || enrollmentsResult || [], [enrollmentsResult]);

  const enrollments = useMemo(() => {
    if (!Array.isArray(rawEnrollments)) return [];
    return rawEnrollments.map((e: RawEnrollment): StudentRow => ({
      id: e.id,
      studentId: e.studentId || e.student?.id,
      student: e.student,
      studentName: `${e.student?.lastNamePaterno || ""} ${e.student?.lastNameMaterno || ""} ${e.student?.names || ""}`.trim(),
      names: e.student?.names || "",
      lastNamePaterno: e.student?.lastNamePaterno || "",
      lastNameMaterno: e.student?.lastNameMaterno || "",
      ci: e.student?.ci || "Sin CI",
      rudeCode: e.student?.rudeCode || "Sin RUDE",
      gender: e.student?.gender || "MASCULINO",
      classroom: e.classroom
        ? `${e.classroom.level} - ${e.classroom.grade} "${e.classroom.section}"`
        : "Sin Asignar",
      classroomInfo: e.classroom,
      status: e.status || "REVISION_SIE",
      hasPhysicalFolder: e.receivedDocuments?.physicalFolder || false,
    }));
  }, [rawEnrollments]);

  const meta = enrollmentsResult?.meta || { total: enrollments.length, totalPages: 1 };

  return {
    list,
    currentYear,
    allowedLevels,
    availableClassrooms,
    classrooms,
    enrollments,
    meta,
    isPending,
    isFetching,
    refetch,
  };
};
