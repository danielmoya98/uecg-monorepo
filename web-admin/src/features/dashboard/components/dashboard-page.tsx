import { useState } from 'react'
import { Server, Building2 } from 'lucide-react'
import { useRouteContext } from '@tanstack/react-router'
import { useRootStats, useGlobalStats, useTeacherStats } from '../hooks/use-dashboard-stats'
import RootMetricsWidget from './root-metrics-widget'
import GlobalMetricsWidget from './global-metrics-widget'
import DirectorMetricsWidget from './director-metrics-widget'
import AdministrativeMetricsWidget from './administrative-metrics-widget'
import TeacherDashboard from './teacher-dashboard'
import SecretaryDashboard from './secretary-dashboard'
import RegencyDashboard from './regency-dashboard'
import { DelegatedTasks } from '@/features/delegations/components/delegated-tasks'

/** Títulos que preceden al nombre en actas ("Lic. Ana…"): el saludo usa el nombre. */
const TITLES = /^(lic|licda?|ing|prof|profa|dr|dra|msc|mgr|sr|sra|srta)\.?$/i

function greetingName(fullName?: string | null) {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean)
  return parts.find((p) => !TITLES.test(p)) ?? parts[0] ?? 'Usuario'
}

export default function DashboardPage() {
  const { can, canAny, user } = useRouteContext({ from: '/_authenticated' })

  const isSuperAdmin = user?.role === 'SUPER_ADMIN'
  const isDirector = user?.role === 'DIRECTOR'
  const isStaffAdmin =
    user?.role === 'ADMINISTRATIVO' ||
    user?.role === 'SECRETARIA' ||
    user?.role === 'REGENTE'
  const isDocente = user?.role === 'DOCENTE'
  const isSecretary = user?.role === 'SECRETARIA'
  const isRegente = user?.role === 'REGENTE'

  const [superAdminTab, setSuperAdminTab] = useState<'system' | 'school'>('system')

  // Layer ABAC Dinámico extraído de la memoria central (Solo SUPER_ADMIN/Root)
  const showRootLayer = isSuperAdmin || can('manage:all', 'all')

  const showAdminLayer =
    (!isSuperAdmin && (isDirector || isStaffAdmin)) ||
    canAny([
      { action: 'read:all', subject: 'Student' },
      { action: 'manage:all', subject: 'Institution' },
      { action: 'read:all', subject: 'Grade' },
      { action: 'manage:all', subject: 'AcademicYear' },
    ])

  const showTeacherLayer =
    isDocente ||
    (!isSuperAdmin &&
      !isDirector &&
      !isStaffAdmin &&
      canAny([
        { action: 'read:own', subject: 'Student' },
        { action: 'update:own', subject: 'Grade' },
        { action: 'create:own', subject: 'Attendance' },
      ]))

  const { data: rootStats, isLoading: isLoadingRoot } = useRootStats({
    enabled: showRootLayer,
  })
  const { data: globalStats, isLoading: isLoadingGlobal } = useGlobalStats({
    enabled: (isSuperAdmin || showAdminLayer) && !isSecretary && !isRegente,
  })
  const { data: teacherStats, isLoading: isLoadingTeacher } = useTeacherStats({
    enabled: showTeacherLayer,
  })

  return (
    <div className="flex flex-col gap-8 w-full pb-10 transition-all duration-500">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-uecg-line pb-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tighter text-uecg-text">
            Hola, <span className="text-uecg-blue">{greetingName(user?.fullName)}</span>
          </h1>
          <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-1">
            {new Date().toLocaleDateString('es-BO', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>

        {/* Selector de Perspectiva para SUPER_ADMIN */}
        {isSuperAdmin && (
          <div className="flex items-center gap-1 bg-gray-100 p-1 border border-uecg-line">
            <button
              type="button"
              onClick={() => setSuperAdminTab('system')}
              className={`flex items-center gap-2 px-3 py-1.5 text-micro font-black uppercase tracking-widest transition-all cursor-pointer ${
                superAdminTab === 'system'
                  ? 'bg-uecg-dark text-white shadow-sm'
                  : 'text-uecg-gray hover:text-uecg-text'
              }`}
            >
              <Server className="w-3.5 h-3.5" /> Estado del sistema
            </button>
            <button
              type="button"
              onClick={() => setSuperAdminTab('school')}
              className={`flex items-center gap-2 px-3 py-1.5 text-micro font-black uppercase tracking-widest transition-all cursor-pointer ${
                superAdminTab === 'school'
                  ? 'bg-uecg-dark text-white shadow-sm'
                  : 'text-uecg-gray hover:text-uecg-text'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Estado del Colegio
            </button>
          </div>
        )}
      </header>

      <div className="flex flex-col gap-10">
        {/* 1. Vista SUPER_ADMIN: Alterna Centro de Mando / Estado Global */}
        {isSuperAdmin && (
          <>
            {superAdminTab === 'system' && (
              <RootMetricsWidget stats={rootStats} isLoading={isLoadingRoot} />
            )}
            {superAdminTab === 'school' && (
              <DirectorMetricsWidget stats={globalStats} isLoading={isLoadingGlobal} />
            )}
          </>
        )}

        {/* 2. Vista DIRECTOR: Estado del Colegio enriquecido con despacho directivo */}
        {!isSuperAdmin && isDirector && (
          <DirectorMetricsWidget stats={globalStats} isLoading={isLoadingGlobal} />
        )}

        {/* 3. Vista Personal Administrativo (Secretaría / Regencia): Estado del Colegio enfocado a secretaría, matrículas y RUDE */}
        {/* Secretaría: su ventanilla (inscripciones, trámites, cupos) de la gestión elegida. */}
        {!isSuperAdmin && !isDirector && isSecretary && <SecretaryDashboard />}

        {/* Regencia: asistencia del día, fugas, citaciones y convivencia. */}
        {!isSuperAdmin && !isDirector && isRegente && <RegencyDashboard />}

        {!isSuperAdmin && !isDirector && isStaffAdmin && !isSecretary && !isRegente && (
          <AdministrativeMetricsWidget stats={globalStats} isLoading={isLoadingGlobal} />
        )}

        {/* 4. Vista para otros perfiles con permisos administrativos globales */}
        {!isSuperAdmin && !isDirector && !isStaffAdmin && showAdminLayer && !showTeacherLayer && (
          <GlobalMetricsWidget stats={globalStats} isLoading={isLoadingGlobal} />
        )}

        {/* 5. Vista DOCENTE: Libreta escolar y jornada del día */}
        {!isSuperAdmin && showTeacherLayer && (
          <TeacherDashboard stats={teacherStats} isLoading={isLoadingTeacher} />
        )}
      </div>

      {/* 6. Sin panel propio (p. ej. un padre): su inicio son las tareas que le delegaron. */}
      {!showRootLayer && !showAdminLayer && !showTeacherLayer && !!user?.delegations?.length && (
        <DelegatedTasks tasks={user.delegations} />
      )}
      {!showRootLayer && !showAdminLayer && !showTeacherLayer && !user?.delegations?.length && (
        <div className="border-2 border-dashed border-uecg-line p-20 text-center bg-gray-50/50" role="alert">
          <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">
            No se detectaron paneles activos para los permisos de su credencial.
          </p>
        </div>
      )}
    </div>
  )
}

