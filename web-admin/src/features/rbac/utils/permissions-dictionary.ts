export interface PermissionInfo {
  module: string
  name: string
  desc: string
}

export const PERMISSIONS_DICT: Record<string, PermissionInfo> = {
  // --- 🏠 DASHBOARD (MÉTRICAS) ---
  'read:all:Dashboard': {
    module: '🏠 MÓDULO: PANEL PRINCIPAL',
    name: 'Ver Dashboard Global',
    desc: 'Permite visualizar estadísticas agregadas, total de alumnos inscritos, alertas críticas y resúmenes de asistencia institucional.',
  },
  'read:own:Dashboard': {
    module: '🏠 MÓDULO: PANEL PRINCIPAL',
    name: 'Ver Dashboard Personal',
    desc: 'Permite visualizar el panel personal, tareas pendientes, avisos particulares y estadísticas reducidas del docente.',
  },

  // --- 👩‍🏫 ASISTENCIA (ATTENDANCE) ---
  'create:own:Attendance': {
    module: '📋 MÓDULO: CONTROL DE ASISTENCIA',
    name: 'Tomar Asistencia Directa',
    desc: 'Habilita al docente a realizar el control de asistencia diario (pase de lista o escaneo de QR) de sus respectivos alumnos asignados.',
  },
  'read:all:Attendance': {
    module: '📋 MÓDULO: CONTROL DE ASISTENCIA',
    name: 'Ver Asistencias del Colegio',
    desc: 'Permite consultar el historial completo de asistencia y retrasos de cualquier estudiante de la institución.',
  },
  'manage:all:Attendance': {
    module: '📋 MÓDULO: CONTROL DE ASISTENCIA',
    name: 'Administrar Toda la Asistencia',
    desc: 'Control total de asistencia: permite justificar faltas, rectificar retrasos y modificar cualquier registro de asistencia.',
  },

  // --- 📝 CALIFICACIONES (GRADES) ---
  'update:own:Grade': {
    module: '📓 MÓDULO: LIBRETA DE NOTAS',
    name: 'Registrar Notas Propias',
    desc: 'Habilita al docente a subir, ponderar y promediar las calificaciones de los estudiantes en sus respectivas materias asignadas (Ley 070).',
  },
  'read:all:Grade': {
    module: '📓 MÓDULO: LIBRETA DE NOTAS',
    name: 'Ver Notas Globales',
    desc: 'Permite consultar el boletín o sábana de calificaciones generales de cualquier estudiante de la institución.',
  },
  'manage:all:Grade': {
    module: '📓 MÓDULO: LIBRETA DE NOTAS',
    name: 'Administración de Calificaciones',
    desc: 'Permite rectificar notas cerradas, validar centralizadores de evaluación y emitir certificados académicos oficiales.',
  },

  // --- 🏫 MATRICULACIÓN E INSCRIPCIONES (ENROLLMENTS) ---
  'read:all:Enrollment': {
    module: '✍️ MÓDULO: ADMISIONES E INSCRIPCIONES',
    name: 'Consultar Inscripciones',
    desc: 'Permite visualizar el listado de reservas, matrículas en curso y solicitudes de ingreso al centro educativo.',
  },
  'write:any:Enrollment': {
    module: '✍️ MÓDULO: ADMISIONES E INSCRIPCIONES',
    name: 'Inscribir Estudiantes',
    desc: 'Habilita a registrar nuevos alumnos en el ciclo lectivo, asignar paralelos y validar depósitos de matrícula.',
  },

  // --- 👥 POBLACIÓN ESCOLAR (STUDENTS) ---
  'read:all:Student': {
    module: '👥 MÓDULO: POBLACIÓN ESCOLAR',
    name: 'Ver Estudiantes (Global)',
    desc: 'Permite buscar y consultar fichas familiares, historiales disciplinarios y expedientes de cualquier alumno.',
  },
  'read:own:Student': {
    module: '👥 MÓDULO: POBLACIÓN ESCOLAR',
    name: 'Ver Estudiantes Propios',
    desc: 'Permite visualizar únicamente la información básica de contacto y rendimiento de los alumnos bajo tutela del docente.',
  },

  // --- 📇 CREDENCIALES (IDENTITY) ---
  'create:any:Identity': {
    module: '💳 MÓDULO: CREDENCIALES (QRs)',
    name: 'Generar Credenciales y QR',
    desc: 'Permite emitir e imprimir credenciales escolares físicas que contienen los códigos QR encriptados para el control biométrico.',
  },

  // --- ⚙️ INFRAESTRUCTURA Y PLANIFICACIÓN ACADÉMICA ---
  'manage:all:Classroom': {
    module: '⚙️ INFRAESTRUCTURA ACADÉMICA',
    name: 'Administrar Aulas y Cursos',
    desc: 'Permite definir los niveles de educación, crear paralelos (ej. 1º de Secundaria "A") e instrumentar asesores de curso.',
  },
  'manage:all:Subject': {
    module: '⚙️ INFRAESTRUCTURA ACADÉMICA',
    name: 'Administrar Catálogo de Materias',
    desc: 'Habilita a crear o dar de baja materias de la malla curricular general (ej. Matemática, Lenguaje, Física, etc.).',
  },
  'manage:all:TeacherAssignment': {
    module: '⚙️ INFRAESTRUCTURA ACADÉMICA',
    name: 'Administrar Asignación Docente',
    desc: 'Habilita a enlazar docentes con materias y aulas específicas, configurando su carga horaria institucional.',
  },
  'manage:all:Timetable': {
    module: '⚙️ INFRAESTRUCTURA ACADÉMICA',
    name: 'Administrar Calendario y Horarios',
    desc: 'Permite configurar el cronograma general de clases, los bloques de horas lectivas y resolver colisiones horarias.',
  },
  'manage:all:PhysicalSpace': {
    module: '⚙️ INFRAESTRUCTURA ACADÉMICA',
    name: 'Administrar Espacios Físicos',
    desc: 'Habilita a añadir laboratorios, canchas o aulas físicas en el mapa para asignar correctamente las locaciones del colegio.',
  },

  // --- 🔐 SEGURIDAD E INFRAESTRUCTURA CRÍTICA ---
  'manage:all:User': {
    module: '🔐 INFRAESTRUCTURA CRÍTICA (SEGURIDAD)',
    name: 'Gestionar Cuentas de Personal',
    desc: 'Permite crear cuentas para directivos, administrativos y docentes, suspender accesos o blanquear contraseñas.',
  },
  'manage:all:Role': {
    module: '🔐 INFRAESTRUCTURA CRÍTICA (SEGURIDAD)',
    name: 'Gestionar Roles y Permisos (RBAC)',
    desc: 'Control total de la matriz de políticas. Permite crear nuevos perfiles (ej. PSICOLOGO) y conceder o denegar habilidades del sistema.',
  },
  'read:all:Audit': {
    module: '🔐 INFRAESTRUCTURA CRÍTICA (SEGURIDAD)',
    name: 'Auditar Logs del Sistema',
    desc: 'Permite ver el historial inmutable de acciones críticas (inicios de sesión, borrado de notas, alteración de políticas) con marcas de tiempo.',
  },
  'manage:all:AcademicYear': {
    module: '📓 MÓDULO: GESTIÓN ACADÉMICA',
    name: 'Administrar Periodos de Clase',
    desc: 'Permite configurar trimesters, arrancar nuevos años de estudio y clausurar periodos lectivos.',
  },
  'manage:all:Institution': {
    module: '⚙️ CONFIGURACIÓN GLOBAL',
    name: 'Administrar Datos de la Institución',
    desc: 'Habilita a modificar el nombre del colegio, dirección, logos, sellos oficiales y configuraciones a nivel del sistema.',
  },
  'read:all:Departure': {
    module: '🚪 MÓDULO: PORTERÍA Y RETIROS',
    name: 'Ver Historial de Salidas',
    desc: 'Consulta las salidas de estudiantes registradas en portería.',
  },
  'create:any:Departure': {
    module: '🚪 MÓDULO: PORTERÍA Y RETIROS',
    name: 'Registrar Salidas',
    desc: 'Verifica el QR de salida y registra el retiro de un estudiante (rol Portero).',
  },
  'manage:all:Departure': {
    module: '🚪 MÓDULO: PORTERÍA Y RETIROS',
    name: 'Administrar Retiros',
    desc: 'Control total sobre salidas, pases temporales y retiro autónomo.',
  },
  'read:all:Discipline': {
    module: '⚖️ MÓDULO: DISCIPLINA',
    name: 'Ver Kárdex Disciplinario',
    desc: 'Consulta faltas y sanciones de cualquier estudiante.',
  },
  'read:own:Discipline': {
    module: '⚖️ MÓDULO: DISCIPLINA',
    name: 'Ver Mi Kárdex Disciplinario',
    desc: 'El estudiante consulta únicamente su propio historial disciplinario.',
  },
  'manage:all:Discipline': {
    module: '⚖️ MÓDULO: DISCIPLINA',
    name: 'Administrar Disciplina',
    desc: 'Registra faltas, cambia el estado de las sanciones y gestiona el kárdex.',
  },
  'manage:all:Notice': {
    module: '📣 MÓDULO: COMUNICACIÓN',
    name: 'Enviar Avisos Masivos',
    desc: 'Envía avisos push a roles o cursos; llegan también a la bandeja de notificaciones de la app. Publica encuestas a las familias.',
  },
  'manage:all:Website': {
    module: '📣 MÓDULO: COMUNICACIÓN',
    name: 'Administrar el Sitio Web',
    desc: 'Edita los comunicados públicos, actividades, logros, testimonios, calendario y WhatsApp de la página pública del colegio.',
  },
  'manage:all:CalendarSeason': {
    module: '📓 MÓDULO: GESTIÓN ACADÉMICA',
    name: 'Configurar Temporadas del Calendario',
    desc: 'Define el descanso pedagógico, el horario de invierno y las suspensiones de clases, y avisa a los padres.',
  },
  'manage:all:Session': {
    module: '🛡️ MÓDULO: SEGURIDAD',
    name: 'Administrar Sesiones',
    desc: 'Ve los dispositivos con sesión abierta de cualquier usuario y puede cerrarlos.',
  },
  'manage:all:GuardianLink': {
    module: '🎓 MÓDULO: ESTUDIANTES',
    name: 'Gestionar Vínculos de Tutores',
    desc: 'Vincula, edita o desvincula tutores de un estudiante y define quién puede recogerlo.',
  },
  'read:all:Citation': {
    module: '⚖️ MÓDULO: DISCIPLINA',
    name: 'Ver Citaciones a Padres',
    desc: 'Consulta las citaciones emitidas a tutores.',
  },
  'read:own:Citation': {
    module: '⚖️ MÓDULO: DISCIPLINA',
    name: 'Ver Mis Citaciones',
    desc: 'El tutor consulta las citaciones dirigidas a él.',
  },
  'manage:all:Citation': {
    module: '⚖️ MÓDULO: DISCIPLINA',
    name: 'Administrar Citaciones',
    desc: 'Emite citaciones, asienta las actas de compromiso y convoca reuniones de padres.',
  },
  'read:all:AnnualClosure': {
    module: '📓 MÓDULO: GESTIÓN ACADÉMICA',
    name: 'Ver Cierre de Gestión',
    desc: 'Consulta el estado y resultados del cierre anual.',
  },
  'read:own:AnnualClosure': {
    module: '📓 MÓDULO: GESTIÓN ACADÉMICA',
    name: 'Ver Mi Resultado Anual',
    desc: 'El estudiante o tutor consulta el resultado anual propio.',
  },
  'manage:all:AnnualClosure': {
    module: '📓 MÓDULO: GESTIÓN ACADÉMICA',
    name: 'Ejecutar Cierre de Gestión',
    desc: 'Cierra la gestión, promueve o reprueba estudiantes.',
  },
  'manage:all:GradeExtension': {
    module: '📓 MÓDULO: LIBRETA DE NOTAS',
    name: 'Conceder Prórrogas de Notas',
    desc: 'Otorga o revoca prórrogas extraordinarias a docentes rezagados.',
  },
  'manage:all:GradeChangeRequest': {
    module: '📓 MÓDULO: LIBRETA DE NOTAS',
    name: 'Resolver Correcciones de Notas',
    desc: 'Aprueba o rechaza solicitudes de corrección de calificaciones.',
  },
  'read:own:Grade': {
    module: '📓 MÓDULO: LIBRETA DE NOTAS',
    name: 'Ver Mis Calificaciones',
    desc: 'El estudiante consulta sus propias notas.',
  },
  'read:own:Enrollment': {
    module: '✍️ MÓDULO: ADMISIONES E INSCRIPCIONES',
    name: 'Ver Mi Inscripción',
    desc: 'El estudiante consulta su propia inscripción.',
  },
  'read:own:Timetable': {
    module: '📋 MÓDULO: CONTROL DE ASISTENCIA',
    name: 'Ver Mi Horario',
    desc: 'El estudiante o tutor consulta el horario propio.',
  },
  'read:own:Guardian': {
    module: '👨‍👩‍👧 MÓDULO: TUTORES',
    name: 'Acceso de Tutor',
    desc: 'Permite al tutor ver a sus hijos: asistencia, notas, disciplina, justificaciones y pases de retiro.',
  },
  'update:all:Student': {
    module: '👥 MÓDULO: POBLACIÓN ESCOLAR',
    name: 'Editar Datos de Estudiantes',
    desc: 'Modifica los datos personales de cualquier estudiante.',
  },
}
