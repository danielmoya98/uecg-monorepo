import { useQuery } from '@tanstack/react-query'
import { useWorkingYear } from '@/features/academic-years'
import { DashboardService } from '../api/dashboard.service'
import type { TeacherStats } from '../types/dashboard.types'
import TeacherMetricsWidget from './teacher-metrics-widget'
import TeacherYearView from './teacher-year-view'

/**
 * Panel del docente según la gestión:
 * - gestión cerrada elegida en el encabezado → su resultado (solo consulta);
 * - vacaciones (la activa aún no empezó o ya terminó) → resultado de la última
 *   gestión cerrada, aviso de inicio y carga de la que viene;
 * - con clases → agenda, asistencia y notas pendientes del día.
 */
export default function TeacherDashboard({ stats, isLoading }: { stats: TeacherStats | undefined; isLoading: boolean }) {
  const working = useWorkingYear()
  const closedId = working.isClosed ? working.data?.id : undefined
  const summary = useQuery({
    queryKey: ['dashboard', 'teacherYearSummary', closedId],
    queryFn: () => DashboardService.getTeacherYearSummary(closedId),
    enabled: !!closedId,
    staleTime: 5 * 60 * 1000,
  })

  if (closedId) return <TeacherYearView summary={summary.data ?? null} isLoading={summary.isLoading} />

  if (stats?.mode === 'VACATION') {
    return (
      <TeacherYearView
        vacation
        summary={stats.yearSummary ?? null}
        isLoading={false}
        upcomingYear={stats.upcomingYear}
        nextYearLoad={stats.nextYearLoad}
      />
    )
  }

  return <TeacherMetricsWidget stats={stats} isLoading={isLoading} />
}
