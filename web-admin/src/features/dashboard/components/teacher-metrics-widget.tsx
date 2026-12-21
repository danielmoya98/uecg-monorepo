import { Link } from "@tanstack/react-router";
import { Clock, ClipboardCheck, ArrowRight, BookOpen, Users } from "lucide-react";
import type { ReactNode } from "react";
import { m } from 'framer-motion'
import { classroomLabel } from "@/features/discipline/lib/classroom-label";
import { useTeacherDay } from "../hooks/use-dashboard-stats";
import type { TeacherStats } from "../types/dashboard.types";
import TeacherTodayAgenda from "./teacher-today-agenda";
import TeacherPending from "./teacher-pending";
import { AnimatedNumber, Button, Skeleton, SkeletonList } from '@/shared/ui'

interface TeacherMetricsWidgetProps {
  stats: TeacherStats | undefined;
  isLoading: boolean;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04 }
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 350, damping: 32 }
  },
};

/** «Mañana» o «el lunes». */
const nextDay = (iso: string, today: string) => {
  const days = (Date.parse(iso) - Date.parse(today)) / 86_400_000
  if (days === 1) return "Mañana"
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("es-BO", {
    weekday: "long",
    ...(days > 6 && { day: "numeric", month: "short" }),
    timeZone: "UTC",
  })
}

export default function TeacherMetricsWidget({ stats, isLoading }: TeacherMetricsWidgetProps) {
  const { data: day, isLoading: isLoadingDay, isError, refetch } = useTeacherDay()
  // Las que hoy dicta un suplente no son suyas.
  const own = day?.classes.filter((c) => c.attendance !== "COVERED") ?? []
  const current = own.find((c) => c.status === "NOW")
  const upcoming = current ?? own.find((c) => c.status === "UPCOMING") ?? day?.next
  const withoutList = own.filter((c) => c.attendance === "PENDING").length
  const open = !!stats && stats.currentTrimester !== "Cerrado"

  return (
    <section aria-labelledby="teacher-metrics-title" className="flex flex-col gap-6">
      <h2
        id="teacher-metrics-title"
        className="text-2xl mt-4 pb-2 border-b border-uecg-line font-black tracking-tighter uppercase text-uecg-text"
      >
        Mi día
      </h2>

      <m.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px border border-uecg-line bg-uecg-line"
      >
        <Metric
          label={current ? "Clase en curso" : "Siguiente clase"}
          icon={<Clock className="text-uecg-blue w-4 h-4" />}
          loading={isLoadingDay}
          value={upcoming?.startTime ?? "—"}
          detail={
            upcoming
              ? [
                  day?.next && nextDay(day.next.date, day.date),
                  upcoming.subjectName,
                  classroomLabel(upcoming.classroom),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Sin clases próximas"
          }
        />
        <Metric
          label="Asistencia de hoy"
          icon={<ClipboardCheck className={`${withoutList ? "text-yellow-600" : "text-green-600"} w-4 h-4`} />}
          loading={isLoadingDay}
          value={!day ? "—" : withoutList ? `${withoutList} sin lista` : "Al día"}
          tone={withoutList ? "text-yellow-600" : "text-green-600"}
          detail={own.length === 1 ? "1 clase hoy" : own.length ? `${own.length} clases hoy` : "Sin clases hoy"}
        />
        <Metric
          label="Estudiantes a cargo"
          icon={<Users className="text-uecg-blue w-4 h-4" />}
          loading={isLoading}
          value={<AnimatedNumber value={stats?.studentsCount ?? 0} />}
          detail="En todos tus cursos"
        />
        <Metric
          label="Calificaciones"
          icon={<BookOpen className="text-uecg-blue w-4 h-4" />}
          loading={isLoading}
          value={stats?.currentTrimester ?? "—"}
          tone={open ? "text-green-600" : "text-uecg-danger"}
          detail={open ? "Se pueden cargar notas" : "Ningún trimestre abierto"}
        />
      </m.div>

      {isLoadingDay && <SkeletonList rows={5} label="Cargando tu día" />}
      {isError && !day && (
        <div role="alert" className="flex flex-col items-center gap-3 border border-uecg-line bg-white p-8 text-caption text-uecg-danger">
          No se pudieron cargar tus clases y pendientes.
          <Button variant="secondary" onClick={() => void refetch()}>Reintentar</Button>
        </div>
      )}
      {day && (
        <div className="grid grid-cols-1 items-start xl:grid-cols-2 gap-6">
          <TeacherTodayAgenda day={day} />
          <TeacherPending day={day} />
        </div>
      )}

      {/* 🚀 ATAJOS RÁPIDOS ANIMADOS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
        <Link 
          to="/attendance" 
          className="no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-uecg-blue focus-visible:ring-offset-2 focus-visible:z-10 rounded block transition-all"
        >
          <m.div
            whileHover={{ y: -3, transition: { duration: 0.15, ease: "easeOut" } }}
            className="border border-uecg-line bg-white hover:border-uecg-blue transition-colors group flex items-stretch h-28 shadow-sm cursor-pointer"
          >
            <div className="w-3 bg-uecg-blue group-hover:bg-blue-600 transition-colors h-full" />
            <div className="p-5 flex flex-col justify-center flex-1">
              <h3 className="text-lg font-black uppercase tracking-tighter text-uecg-text group-hover:text-uecg-blue transition-colors">
                Tomar Asistencia
              </h3>
              <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-1">
                Ingresar al libro diario
              </p>
            </div>
            <div className="p-5 flex items-center justify-center">
              <ArrowRight className="text-uecg-gray group-hover:text-uecg-blue group-hover:translate-x-2 transition-all w-5 h-5" aria-hidden="true" />
            </div>
          </m.div>
        </Link>

        <Link 
          to="/grades" 
          className="no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-uecg-dark focus-visible:ring-offset-2 focus-visible:z-10 rounded block transition-all"
        >
          <m.div
            whileHover={{ y: -3, transition: { duration: 0.15, ease: "easeOut" } }}
            className="border border-uecg-line bg-white hover:border-uecg-text transition-colors group flex items-stretch h-28 shadow-sm cursor-pointer"
          >
            <div className="w-3 bg-uecg-dark group-hover:bg-black transition-colors h-full" />
            <div className="p-5 flex flex-col justify-center flex-1">
              <h3 className="text-lg font-black uppercase tracking-tighter text-uecg-text">
                Libreta Escolar
              </h3>
              <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-1">
                Registrar notas Ley 070
              </p>
            </div>
            <div className="p-5 flex items-center justify-center">
              <BookOpen className="text-uecg-gray group-hover:text-uecg-text group-hover:scale-110 transition-all w-5 h-5" aria-hidden="true" />
            </div>
          </m.div>
        </Link>
      </div>
    </section>
  );
}

function Metric({
  label,
  icon,
  value,
  detail,
  loading,
  tone = "text-uecg-blue",
}: {
  label: string;
  icon: ReactNode;
  value: ReactNode;
  detail: string;
  loading: boolean;
  tone?: string;
}) {
  return (
    <m.div variants={itemVariants} role="region" aria-label={label} className="flex min-h-32 flex-col justify-between gap-3 bg-white p-5">
      <div className="flex items-start justify-between">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">{label}</span>
        {icon}
      </div>
      <div aria-live="polite" aria-busy={loading}>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <span className={`block text-2xl font-black tracking-tighter leading-none ${tone}`}>{value}</span>
            <span className="mt-1 block text-caption text-uecg-gray">{detail}</span>
          </>
        )}
      </div>
    </m.div>
  );
}
