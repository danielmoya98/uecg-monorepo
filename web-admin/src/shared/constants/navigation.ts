import {
  LayoutGrid,
  BookOpen,
  Users,
  CalendarCheck2,
  CalendarClock,
  UserCheck,
  GraduationCap,
  MapPin,
  type LucideIcon,
  ScanFace,
  ClipboardCheck,
  ListChecks,
  Columns3,
  PenTool,
  ShieldAlert,
  ActivitySquare,
  UsersRound,
  RefreshCcw,
  CalendarDays,
  Settings,
  Megaphone,
  MonitorSmartphone,
  Globe,
  BellRing,
  Landmark,
  Vote,
} from "lucide-react";
import type { AppPath } from "./app-paths";

export type NavItem = {
  name: string;
  href: AppPath;
  icon: LucideIcon;
  desc?: string;
  permissions: string[];
  hideIfHas?: string[]; // El escudo anti-duplicados para ABAC
  /** Solo si el docente asesora algún curso (`useAdvisedClassrooms`). */
  advisorOnly?: boolean;
};

export type NavCategory = {
  id: string;
  title: string;
  icon?: LucideIcon;
  items: NavItem[];
};

export const MASTER_SIDEBAR_CATEGORIES: NavCategory[] = [
  // --- 🏠 PANEL PRINCIPAL ---
  {
    id: "main",
    title: "Inicio",
    items: [
      {
        name: "Panel Principal",
        href: "/dashboard",
        icon: LayoutGrid,
        desc: "Vista general y estado del sistema",
        permissions: ["read:all:Dashboard", "read:own:Dashboard"],
      },
    ],
  },

  // --- 👨‍🏫 GESTIÓN DE AULA (Docentes) ---
  {
    id: "classroom_ops",
    title: "Gestión de Aula",
    items: [
      {
        name: "Mi Horario",
        href: "/timetables",
        icon: CalendarClock,
        desc: "Horario asignado",
        permissions: ["read:own:Timetable"],
        hideIfHas: ["manage:all:Timetable"],
      },
      {
        name: "Tomar Asistencia",
        href: "/attendance",
        icon: ClipboardCheck,
        desc: "Pase de lista y QR",
        permissions: ["create:own:Attendance"],
        hideIfHas: ["read:all:Attendance", "manage:all:Attendance"],
      },
      {
        name: "Libreta de Notas",
        href: "/grades",
        icon: PenTool,
        desc: "Registro de notas Ley 070",
        permissions: ["update:own:Grade"],
        hideIfHas: ["read:all:Grade", "manage:all:Grade"],
      },
      {
        name: "Estudiantes en Riesgo",
        href: "/at-risk",
        icon: BellRing,
        desc: "Quiénes van mal en tus materias y por qué",
        permissions: ["update:own:Grade"],
        hideIfHas: ["read:all:Grade", "manage:all:Grade"],
      },
      {
        name: "Mi Curso",
        href: "/my-classroom",
        icon: UsersRound,
        desc: "El curso que asesoras: notas, asistencia y conducta",
        permissions: ["read:own:Enrollment"],
        advisorOnly: true,
      },
      {
        name: "Reuniones de Padres",
        href: "/parent-meetings",
        icon: CalendarCheck2,
        desc: "Convoca a los tutores de tu curso y mira quién asistirá",
        permissions: ["read:own:Enrollment"],
        hideIfHas: ["manage:all:Citation"],
        advisorOnly: true,
      },
    ],
  },

  // --- 🏫 SECRETARÍA Y ALUMNADO ---
  {
    id: "secretariat",
    title: "Secretaría & Alumnos",
    items: [
      {
        name: "Inscripciones",
        href: "/enrollments",
        icon: UserCheck,
        desc: "Matriculación",
        permissions: ["read:all:Enrollment", "write:any:Enrollment"],
      },
      {
        name: "Población Escolar",
        href: "/students",
        icon: GraduationCap,
        desc: "Gestión de estudiantes",
        permissions: ["read:all:Student", "read:own:Student"],
      },
      {
        name: "Actualizaciones RUDE",
        href: "/data-updates",
        icon: RefreshCcw,
        desc: "Bandeja de resoluciones de apoderados",
        permissions: ["read:all:Student"],
      },
      {
        name: "Carnetización (QRs)",
        href: "/identity",
        icon: ScanFace,
        desc: "Generación masiva de credenciales",
        permissions: ["create:any:Identity"],
      },
      {
        name: "Control de Asistencia",
        href: "/attendance",
        icon: ClipboardCheck,
        desc: "Monitor en vivo del colegio",
        permissions: ["read:all:Attendance", "manage:all:Attendance"],
      },
      {
        name: "Sábanas de Notas",
        href: "/grades",
        icon: BookOpen,
        desc: "Reportes globales de calificaciones",
        permissions: ["read:all:Grade"],
      },
      {
        name: "Comparar Notas",
        href: "/grade-comparison",
        icon: Columns3,
        desc: "Promedios y reprobados por curso y materia",
        permissions: ["manage:all:TeacherAssignment"],
      },
      {
        name: "Indicadores Distrital",
        href: "/district-indicators",
        icon: Landmark,
        desc: "Matrícula, abandono y aprobación para informar a la Distrital",
        permissions: ["read:all:Enrollment"],
      },
      {
        name: "Alertas Tempranas",
        href: "/early-alerts",
        icon: BellRing,
        desc: "Estudiantes en riesgo por notas, faltas o conducta",
        permissions: ["read:all:Student"],
      },
      {
        name: "Cumplimiento Docente",
        href: "/teacher-compliance",
        icon: ListChecks,
        desc: "Clases sin asistencia y notas atrasadas por docente",
        permissions: ["manage:all:TeacherAssignment"],
      },
      {
        name: "Regencia & Disciplina",
        href: "/discipline",
        icon: ShieldAlert,
        desc: "Kárdex disciplinario y citaciones a padres",
        permissions: ["read:all:Discipline", "manage:all:Discipline"],
      },
      {
        name: "Reuniones de Padres",
        href: "/parent-meetings",
        icon: CalendarCheck2,
        desc: "Convocatoria, confirmaciones y asistencia de los tutores",
        permissions: ["manage:all:Citation"],
      },
      {
        name: "Avisos y Comunicados",
        href: "/notices",
        icon: Megaphone,
        desc: "Envío de avisos push a roles y cursos",
        permissions: ["manage:all:Notice"],
      },
      {
        name: "Encuestas",
        href: "/surveys",
        icon: Vote,
        desc: "Preguntas rápidas y anónimas a las familias",
        permissions: ["manage:all:Notice"],
      },
      {
        name: "Sitio Web",
        href: "/website",
        icon: Globe,
        desc: "Comunicados, actividades y contacto de la página pública",
        permissions: ["manage:all:Website"],
      },
    ],
  },

  // --- ⚙️ PLANIFICACIÓN ACADÉMICA ---
  {
    id: "academic_planning",
    title: "Planificación Académica",
    items: [
      {
        name: "Gestiones Escolares",
        href: "/academic-years",
        icon: CalendarDays,
        desc: "Ciclos lectivos y trimestres",
        permissions: ["manage:all:AcademicYear", "read:all:AcademicYear"],
      },
      {
        name: "Cursos y Paralelos",
        href: "/classrooms",
        icon: Users,
        desc: "Gestión de aulas",
        permissions: ["manage:all:Classroom"],
      },
      {
        name: "Materias",
        href: "/subjects",
        icon: BookOpen,
        desc: "Catálogo de materias",
        permissions: ["manage:all:Subject"],
      },
      {
        name: "Carga Horaria",
        href: "/teacher-assignments",
        icon: CalendarClock,
        desc: "Asignación docente",
        permissions: ["manage:all:TeacherAssignment"],
      },
      {
        name: "Gestión de Horarios",
        href: "/timetables",
        icon: CalendarClock,
        desc: "Armado de horarios generales",
        permissions: ["manage:all:Timetable"],
      },
      {
        name: "Espacios Físicos",
        href: "/physical-spaces",
        icon: MapPin,
        desc: "Aulas, laboratorios y canchas",
        permissions: ["manage:all:PhysicalSpace"],
      },
      {
        name: "Cierre & Promoción",
        href: "/academic-closure",
        icon: GraduationCap,
        desc: "Promedios anuales, recuperatorios y migración",
        permissions: ["manage:all:AnnualClosure", "manage:all:AcademicYear"],
      },
    ],
  },

  // --- 🔐 SISTEMA Y SEGURIDAD ---
  {
    id: "system_security",
    title: "Sistema & Seguridad",
    items: [
      {
        name: "Cuentas de Personal",
        href: "/users",
        icon: UsersRound,
        desc: "Administradores y Docentes",
        permissions: ["manage:all:User"],
      },
      {
        name: "Control de Accesos",
        href: "/rbac",
        icon: ShieldAlert,
        desc: "Roles y permisos",
        permissions: ["manage:all:Role"],
      },
      {
        name: "Auditoría",
        href: "/audit",
        icon: ActivitySquare,
        desc: "Logs y trazabilidad",
        permissions: ["read:all:Audit"],
      },
      {
        name: "Sesiones Activas",
        href: "/sessions",
        icon: MonitorSmartphone,
        desc: "Dispositivos con sesión abierta",
        permissions: ["manage:all:Session"],
      },
      {
        name: "Configuración",
        href: "/settings",
        icon: Settings,
        desc: "Ajustes del colegio",
        permissions: ["manage:all:Institution", "read:all:Institution"],
      },
    ],
  },
];

// Compatibilidad hacia atrás
export const MASTER_SIDEBAR_LINKS: NavItem[] = MASTER_SIDEBAR_CATEGORIES.flatMap(
  (cat) => cat.items
);

/**
 * Entrada del menú que corresponde a una ruta, con su categoría. Si una ruta aparece en
 * dos categorías (p. ej. /attendance para docente y para Secretaría), elige la que el rol
 * puede ver. Lo usan el título de la pestaña y las migas de pan.
 */
export function findNavMatch(
  pathname: string,
  permissions: string[],
): { category: NavCategory; item: NavItem } | undefined {
  const root = permissions.includes("manage:all:all");
  const candidates = MASTER_SIDEBAR_CATEGORIES.flatMap((category) =>
    category.items
      .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
      .map((item) => ({ category, item })),
  );
  const visible = (item: NavItem) =>
    (root || item.permissions.some((p) => permissions.includes(p))) &&
    !(item.hideIfHas ?? []).some((p) => permissions.includes(p));
  return candidates.find(({ item }) => visible(item)) ?? candidates[0];
}
