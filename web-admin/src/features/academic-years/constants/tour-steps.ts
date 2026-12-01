import type { AppPath } from "@/shared/constants/app-paths"
export interface TourStepConfig {
  id: string
  stepNumber: number
  route: AppPath
  selector: string
  fallbackSelector: string
  title: string
  description: string
  actionHint: string
  actionButtonSelector?: string
  actionButtonLabel?: string
}

/**
 * Recorrido de puesta en marcha de la directora, en el orden que exigen las
 * dependencias (cada paso necesita los anteriores). Los `id` coinciden con los
 * pasos de `GET /academic-years/readiness`.
 */
export const DIRECTOR_TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'intro',
    stepNumber: 0,
    route: '/dashboard',
    selector: '#tour-year-selector',
    fallbackSelector: '#tour-year-selector',
    title: '🏛️ Bienvenida a la Gestión Escolar',
    description:
      'Aquí eliges la gestión con la que trabajas. Cursos, materias, carga horaria, horarios, inscripciones y notas corresponden a la gestión elegida.',
    actionHint:
      'Te guiaremos paso a paso para dejar el colegio listo. Puedes cerrar la guía y retomarla con el botón "Guía de Gestión" de la barra superior.',
  },
  {
    id: 'academic_year',
    stepNumber: 1,
    route: '/academic-years',
    selector: '#btn-new-academic-year',
    fallbackSelector: '[data-tour="tour-nav-academic-years"]',
    title: 'Gestión y trimestres',
    description:
      'Crea la gestión del año con su fecha de inicio y fin; el sistema arma los 3 trimestres. Puede quedar "En planificación" mientras preparas el colegio: la activas al final.',
    actionHint: 'Pulsa "+ Nueva Gestión", completa las fechas y guarda.',
    actionButtonSelector: '#btn-new-academic-year',
    actionButtonLabel: 'Abrir formulario de gestión',
  },
  {
    id: 'catalog_spaces',
    stepNumber: 2,
    route: '/subjects',
    selector: '#btn-new-subject',
    fallbackSelector: '[data-tour="tour-nav-subjects"]',
    title: 'Catálogo de materias',
    description:
      'Registra las materias del currículo (Matemática, Lenguaje, Ciencias…) con su área y campo de saberes. Sin materias no se puede asignar la carga horaria.',
    actionHint: 'Pulsa "+ Nueva Materia" y registra cada materia que se dicta.',
    actionButtonSelector: '#btn-new-subject',
    actionButtonLabel: 'Registrar materia',
  },
  {
    id: 'class_periods',
    stepNumber: 3,
    route: '/settings',
    selector: '[data-tab="operation"]',
    fallbackSelector: '[data-tour="tour-nav-settings"]',
    title: 'Periodos de clase (campanario)',
    description:
      'Define la hora de inicio y fin de cada periodo y los recreos. Los horarios semanales y la asistencia por clase se arman sobre estos periodos.',
    actionHint: 'Abre la pestaña "Operación & Campanario", baja hasta "El Campanario" y usa "Añadir Bloque" para cada periodo.',
    actionButtonSelector: '[data-tab="operation"]',
    actionButtonLabel: 'Abrir el campanario',
  },
  {
    id: 'classrooms',
    stepNumber: 4,
    route: '/classrooms',
    selector: '#btn-new-classroom',
    fallbackSelector: '[data-tour="tour-nav-classrooms"]',
    title: 'Cursos y paralelos',
    description:
      'Crea los cursos de la gestión (Primaria y Secundaria). Puedes crear curso por curso o usar la creación masiva.',
    actionHint: 'Pulsa "+ Nueva Aula" para crear un paralelo o usa la creación masiva.',
    actionButtonSelector: '#btn-new-classroom',
    actionButtonLabel: 'Crear curso',
  },
  {
    id: 'staff',
    stepNumber: 5,
    route: '/users',
    selector: '#btn-new-user',
    fallbackSelector: '[data-tour="tour-nav-users"]',
    title: 'Plantel docente',
    description:
      'Crea las cuentas de los profesores (y del personal de secretaría o regencia). Cada docente recibe una clave temporal y la cambia en su primer ingreso.',
    actionHint: 'Pulsa "+ Nuevo Usuario" y elige el rol Docente.',
    actionButtonSelector: '#btn-new-user',
    actionButtonLabel: 'Registrar docente',
  },
  {
    id: 'teacher_assignments',
    stepNumber: 6,
    route: '/teacher-assignments',
    selector: '#btn-link-teacher-assignment',
    fallbackSelector: '[data-tour="tour-nav-teacher-assignments"]',
    title: 'Carga horaria docente',
    description:
      'Vincula a cada profesor con las materias que dicta en cada curso. Así el docente ve sus listas en la app móvil.',
    actionHint: 'Elige el curso, la materia y el profesor, y pulsa "Vincular".',
  },
  {
    id: 'timetables',
    stepNumber: 7,
    route: '/timetables',
    selector: '#btn-export-timetables',
    fallbackSelector: '[data-tour="tour-nav-timetables"]',
    title: 'Horarios semanales',
    description:
      'Arma la grilla de clases de lunes a viernes. El sistema evita choques de horas entre docentes y ambientes.',
    actionHint: 'Elige un curso para abrir su grilla y ubica cada materia en un periodo.',
  },
  {
    id: 'enrollments',
    stepNumber: 8,
    route: '/enrollments',
    selector: '#btn-new-enrollment',
    fallbackSelector: '[data-tour="tour-nav-enrollments"]',
    title: 'Inscripción de estudiantes',
    description:
      'Inscribe a los estudiantes en sus cursos: uno por uno con la ficha RUDE o por importación masiva.',
    actionHint: 'Usa "+ Inscripción Manual" para inscribir un estudiante.',
    actionButtonSelector: '#btn-new-enrollment',
    actionButtonLabel: 'Abrir ficha RUDE',
  },
  {
    id: 'identity',
    stepNumber: 9,
    route: '/identity',
    selector: '#btn-generate-cards',
    fallbackSelector: '[data-tour="tour-nav-identity"]',
    title: 'Carnets con QR',
    description:
      'Genera los carnets estudiantiles con código QR para la asistencia y la portería.',
    actionHint: 'Elige los cursos y pulsa "Ejecutar Generación" para descargar los carnets en PDF.',
  },
  {
    id: 'first_trimester',
    stepNumber: 10,
    route: '/academic-years',
    selector: '#btn-new-academic-year',
    fallbackSelector: '[data-tour="tour-nav-academic-years"]',
    title: 'Activar la gestión y abrir el 1er trimestre',
    description:
      'Cuando empiecen las clases, activa la gestión y abre el 1er trimestre en el cajón de trimestres: desde ahí los docentes registran notas y asistencia.',
    actionHint: 'Con esto el colegio queda listo para el año escolar.',
  },
]
