import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { DashboardService } from "../api/dashboard.service";
import type { RootStats, GlobalStats, TeacherStats, SecretaryStats, RegencyStats } from "../types/dashboard.types";

export function useRootStats(options?: Partial<UseQueryOptions<RootStats>>) {
  return useQuery<RootStats>({
    queryKey: ["rootDashboardStats"],
    queryFn: DashboardService.getRootStats,
    refetchInterval: 300000,
    ...options,
  });
}

export function useGlobalStats(options?: Partial<UseQueryOptions<GlobalStats>>) {
  return useQuery<GlobalStats>({
    queryKey: ["globalDashboardStats"],
    queryFn: DashboardService.getGlobalStats,
    refetchInterval: 300000,
    ...options,
  });
}

export function useTeacherStats(options?: Partial<UseQueryOptions<TeacherStats>>) {
  return useQuery<TeacherStats>({
    queryKey: ["teacherDashboardStats"],
    queryFn: DashboardService.getTeacherStats,
    staleTime: 5 * 60 * 1000,
    ...options,
  });
}

/** «Mi día» del docente: se vuelve a pedir al regresar de tomar lista y mientras la pantalla está abierta. */
export function useTeacherDay() {
  return useQuery({
    queryKey: ["teacherDay"],
    queryFn: DashboardService.getTeacherDay,
    staleTime: 0,
    refetchInterval: 2 * 60 * 1000,
  });
}

/** Panel de secretaría de la gestión de trabajo (la del selector del encabezado). */
export function useSecretaryStats(academicYearId: string | undefined, options?: { enabled?: boolean }) {
  return useQuery<SecretaryStats | null>({
    queryKey: ["secretaryDashboardStats", academicYearId ?? null],
    queryFn: () => DashboardService.getSecretaryStats(academicYearId),
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}

/** Panel de regencia (gestión activa). Se refresca seguido: la asistencia cambia durante la mañana. */
export function useRegencyStats(options?: { enabled?: boolean }) {
  return useQuery<RegencyStats | null>({
    queryKey: ["regencyDashboardStats"],
    queryFn: DashboardService.getRegencyStats,
    staleTime: 30 * 1000,
    refetchInterval: 2 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}
