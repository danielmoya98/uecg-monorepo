import { AnimatedNumber } from '@/shared/ui'
import { Link, useRouteContext } from '@tanstack/react-router'
import {
  Users,
  ClipboardList,
  School,
  ArrowRight,
  CheckCircle2,
  Calendar,
  CalendarCheck,
  ShieldAlert,
} from 'lucide-react'
import { m } from 'framer-motion'
import type { GlobalStats } from '../types/dashboard.types'
import GlobalMetricsWidget from './global-metrics-widget'

interface AdministrativeMetricsWidgetProps {
  stats: GlobalStats | undefined
  isLoading: boolean
}

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 350, damping: 32 },
  },
}

export default function AdministrativeMetricsWidget({
  stats,
  isLoading,
}: AdministrativeMetricsWidgetProps) {
  // Solo se ofrecen accesos que el rol puede abrir (regencia no inscribe ni gestiona aulas).
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canEnroll = can('read:all', 'Enrollment')
  const canClassrooms = can('manage:all', 'Classroom')
  const shortcuts = [
    {
      to: '/enrollments' as const,
      label: 'Inscripciones',
      icon: ClipboardList,
      ok: canEnroll,
    },
    {
      to: '/students' as const,
      label: 'Estudiantes / RUDE',
      icon: Users,
      ok: can('read:all', 'Student'),
    },
    {
      to: '/attendance' as const,
      label: 'Asistencia',
      icon: CalendarCheck,
      ok: can('read:all', 'Attendance'),
    },
    {
      to: '/discipline' as const,
      label: 'Disciplina',
      icon: ShieldAlert,
      ok: can('read:all', 'Discipline'),
    },
    {
      to: '/classrooms' as const,
      label: 'Aulas y Cupos',
      icon: School,
      ok: canClassrooms,
    },
    {
      to: '/academic-years' as const,
      label: 'Gestión Escolar',
      icon: Calendar,
      ok: can('read:all', 'AcademicYear') || can('manage:all', 'AcademicYear'),
    },
  ].filter((s) => s.ok)

  return (
    <section
      aria-labelledby="administrative-dashboard-title"
      className="flex flex-col gap-8 transition-all duration-500"
    >
      {/* 1. Métrica Global Reutilizada: Estado Oficial del Colegio */}
      <GlobalMetricsWidget stats={stats} isLoading={isLoading} />

      {/* 2. Sección de Operaciones de Secretaría y Ventanilla Escolar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel de Trámites y Matrícula RUDE: solo para quien inscribe */}
        {canEnroll && (
          <m.div
            variants={itemVariants}
            initial="hidden"
            animate="visible"
            className="border border-uecg-line bg-white p-5 flex flex-col justify-between shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-uecg-blue" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
                    Ventanilla de Matrícula y Admisiones
                  </h3>
                </div>
                <span className="text-micro tabular-nums font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                  Operaciones SIE / RUDE
                </span>
              </div>

              <p className="text-xs text-uecg-gray mb-4">
                Control de registros RUDE, inscripción de nuevos alumnos, gestión de cupos por curso
                y actualización de datos escolares.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-uecg-line p-3 bg-gray-50/50">
                  <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block mb-1">
                    Inscripciones Regulares
                  </span>
                  <span className="text-xs font-black text-uecg-text flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Módulo Habilitado
                  </span>
                  <p className="text-micro text-uecg-gray mt-1">
                    Asignación directa a cursos y paralelos.
                  </p>
                </div>

                <div className="border border-uecg-line p-3 bg-gray-50/50">
                  <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block mb-1">
                    Padrón de Estudiantes
                  </span>
                  <span className="text-xs font-black text-uecg-text flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-uecg-blue" />
                    Fichas RUDE Oficiales
                  </span>
                  <p className="text-micro text-uecg-gray mt-1">
                    Actualización de expedientes y tutores.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-uecg-line flex justify-end gap-3">
              <Link
                to="/enrollments"
                className="text-micro font-black uppercase tracking-wider text-uecg-blue hover:underline flex items-center gap-1"
              >
                Ir a Inscripciones <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </m.div>
        )}

        {/* Panel de Infraestructura y Aulas */}
        <m.div
          variants={itemVariants}
          initial="hidden"
          animate="visible"
          className="border border-uecg-line bg-white p-5 flex flex-col justify-between shadow-sm"
        >
          <div>
            <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
              <div className="flex items-center gap-2">
                <School className="w-4 h-4 text-uecg-blue" />
                <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
                  Padrón de Infraestructura y Cursos
                </h3>
              </div>
              <span className="text-micro tabular-nums font-bold uppercase text-uecg-text bg-gray-100 px-2 py-0.5 border border-uecg-line">
                Capacidad Escolar
              </span>
            </div>

            <p className="text-xs text-uecg-gray mb-4">
              Supervisión de aulas habilitadas, asignación de paralelos y seguimiento de estudiantes
              matriculados.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="border border-uecg-line p-3 bg-gray-50/40 text-center">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                  Cursos Habilitados
                </span>
                <span className="text-2xl font-black text-uecg-text mt-1 block">
                  <AnimatedNumber value={stats?.classrooms ?? 0} />
                </span>
              </div>

              <div className="border border-uecg-line p-3 bg-gray-50/40 text-center">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                  Alumnos en Sistema
                </span>
                <span className="text-2xl font-black text-uecg-blue mt-1 block">
                  <AnimatedNumber value={stats?.students ?? 0} />
                </span>
              </div>
            </div>
          </div>

          {canClassrooms && (
            <div className="mt-5 pt-3 border-t border-uecg-line flex justify-end">
              <Link
                to="/classrooms"
                className="text-micro font-black uppercase tracking-wider text-uecg-blue hover:underline flex items-center gap-1"
              >
                Gestionar Aulas y Cupos <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          )}
        </m.div>
      </div>

      {/* 3. Atajos Rápidos de Secretaría / Administrativo */}
      <div className="border border-uecg-line bg-white p-5 shadow-sm">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block mb-3">
          Accesos Directos
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {shortcuts.map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
            >
              <q.icon className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
              <span className="text-micro font-black uppercase tracking-wider">{q.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
