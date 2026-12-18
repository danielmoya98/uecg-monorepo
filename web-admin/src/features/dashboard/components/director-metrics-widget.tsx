import { AnimatedNumber } from '@/shared/ui'
import { Link } from '@tanstack/react-router'
import {
  Users,
  Calendar,
  Clock,
  ArrowRight,
  UserCheck,
  CheckCircle2,
  BookOpen,
} from 'lucide-react'
import { m } from 'framer-motion'
import type { GlobalStats } from '../types/dashboard.types'
import GlobalMetricsWidget from './global-metrics-widget'
import { DirectorPendingPanel } from './director-pending-panel'

interface DirectorMetricsWidgetProps {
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

export default function DirectorMetricsWidget({
  stats,
  isLoading,
}: DirectorMetricsWidgetProps) {
  return (
    <section
      aria-labelledby="director-dashboard-title"
      className="flex flex-col gap-8 transition-all duration-500"
    >
      {/* 1. Métrica Global Reutilizada: Estado Oficial del Colegio */}
      <GlobalMetricsWidget stats={stats} isLoading={isLoading} />

      <DirectorPendingPanel stats={stats} isLoading={isLoading} />

      {/* 2. Sección de Despacho Directivo: Control y Supervisión */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel de Decisiones Académicas y Calificaciones */}
        <m.div
          variants={itemVariants}
          initial="hidden"
          animate="visible"
          className="border border-uecg-line bg-white p-5 flex flex-col justify-between shadow-sm"
        >
          <div>
            <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-uecg-blue" />
                <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
                  Despacho Directivo: Notas y Plazos
                </h3>
              </div>
              <span className="text-micro font-mono font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                Reglamento 070
              </span>
            </div>

            <p className="text-xs text-uecg-gray mb-4">
              Supervisión de centralizadores trimestrales, autorización de prórrogas excepcionales para docentes y control de cierres pedagógicos.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-uecg-line p-3 bg-gray-50/50">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block mb-1">
                  Supervisión de Calificaciones
                </span>
                <span className="text-xs font-black text-uecg-text flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Habilitado para Dirección
                </span>
                <p className="text-micro text-uecg-gray mt-1">
                  Revisión de actas y libretas escolares.
                </p>
              </div>

              <div className="border border-uecg-line p-3 bg-gray-50/50">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block mb-1">
                  Gestión y Periodos
                </span>
                <span className="text-xs font-black text-uecg-text flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-uecg-blue" />
                  Calendario Escolar
                </span>
                <p className="text-micro text-uecg-gray mt-1">
                  Apertura y cierre de trimestres oficiales.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-uecg-line flex justify-end">
            <Link
              to="/grades"
              className="text-micro font-black uppercase tracking-wider text-uecg-blue hover:underline flex items-center gap-1"
            >
              Revisar Calificaciones y Actas <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </m.div>

        {/* Panel de Supervisión y Asistencia */}
        <m.div
          variants={itemVariants}
          initial="hidden"
          animate="visible"
          className="border border-uecg-line bg-white p-5 flex flex-col justify-between shadow-sm"
        >
          <div>
            <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-uecg-blue" />
                <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
                  Supervisión del Plantel y Aulas
                </h3>
              </div>
              <span className="text-micro font-mono font-bold uppercase text-uecg-text bg-gray-100 px-2 py-0.5 border border-uecg-line">
                Gestión Activa
              </span>
            </div>

            <p className="text-xs text-uecg-gray mb-4">
              Monitoreo continuo de cumplimiento de horarios, asistencia estudiantil en tiempo real y asignaciones docentes por aula.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="border border-uecg-line p-3 bg-gray-50/40 text-center">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                  Estudiantes Matriculados
                </span>
                <span className="text-2xl font-black text-uecg-blue mt-1 block">
                  <AnimatedNumber value={stats?.students ?? 0} />
                </span>
              </div>

              <div className="border border-uecg-line p-3 bg-gray-50/40 text-center">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                  Docentes en Funciones
                </span>
                <span className="text-2xl font-black text-uecg-text mt-1 block">
                  <AnimatedNumber value={stats?.assignedTeachers ?? stats?.teachers ?? 0} />
                </span>
                <span className="text-micro text-uecg-gray block mt-0.5 font-medium">
                  de {stats?.totalTeachers ?? stats?.teachers ?? 0} en el plantel
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-uecg-line flex items-center justify-between">
            <Link
              to="/teacher-assignments"
              className="text-micro font-black uppercase tracking-wider text-uecg-blue hover:underline flex items-center gap-1"
            >
              Asignación Docente <ArrowRight className="w-3 h-3" />
            </Link>
            <Link
              to="/attendance"
              className="text-micro font-black uppercase tracking-wider text-uecg-gray hover:text-uecg-text hover:underline flex items-center gap-1"
            >
              Control de Asistencia General <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </m.div>
      </div>

      {/* 3. Atajos Rápidos del Director */}
      <div className="border border-uecg-line bg-white p-5 shadow-sm">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block mb-3">
          Accesos Directos de Dirección Titular
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            to="/academic-years"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <Calendar className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-micro font-black uppercase tracking-wider">
              Gestión Escolar
            </span>
          </Link>

          <Link
            to="/grades"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <BookOpen className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-micro font-black uppercase tracking-wider">
              Calificaciones
            </span>
          </Link>

          <Link
            to="/classrooms"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <Calendar className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-micro font-black uppercase tracking-wider">
              Cursos y Aulas
            </span>
          </Link>

          <Link
            to="/students"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <Users className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-micro font-black uppercase tracking-wider">
              Padrón Alumnos
            </span>
          </Link>
        </div>
      </div>
    </section>
  )
}
