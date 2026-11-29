/** Traduce método + ruta de un registro antiguo a una acción legible. */
export interface SemanticAuditAction {
  category: string
  action: string
  badgeColor: string
}

export const parseAuditAction = (method: string, route: string): SemanticAuditAction => {
  const cleanRoute = (route || '').split('?')[0]
  const m = (method || '').toUpperCase()

  // Gestión Académica & Trimestres
  if (cleanRoute.includes('/academic-years')) {
    if (m === 'POST') {
      return {
        category: 'GESTIÓN ESCOLAR',
        action: 'Creó nueva gestión académica',
        badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800',
      }
    }
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'GESTIÓN ESCOLAR',
        action: 'Actualizó nombre oficial o fechas de gestión',
        badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800',
      }
    }
    if (m === 'DELETE') {
      return {
        category: 'GESTIÓN ESCOLAR',
        action: 'Eliminó registro de gestión escolar',
        badgeColor: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800',
      }
    }
  }
  if (cleanRoute.includes('/trimesters')) {
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'CALENDARIO ESCOLAR',
        action: 'Apertura / Clausura o cambio de fechas de trimestre',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800',
      }
    }
  }
  // Campanario / Bloques de Horario
  if (cleanRoute.includes('/class-periods')) {
    if (m === 'POST') {
      return {
        category: 'CAMPANARIO',
        action: 'Agregó nuevo bloque o timbre horario',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800',
      }
    }
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'CAMPANARIO',
        action: 'Modificó horas de período / bloque',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800',
      }
    }
    if (m === 'DELETE') {
      return {
        category: 'CAMPANARIO',
        action: 'Eliminó bloque horario del campanario',
        badgeColor: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800',
      }
    }
  }
  // Calificaciones
  if (cleanRoute.includes('/grades')) {
    if (m === 'POST') {
      return {
        category: 'CALIFICACIONES',
        action: 'Asentó registro de calificaciones',
        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800',
      }
    }
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'CALIFICACIONES',
        action: 'Rectificó nota o ponderación',
        badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800',
      }
    }
  }
  // Asistencia
  if (cleanRoute.includes('/attendance')) {
    if (m === 'POST') {
      return {
        category: 'ASISTENCIA',
        action: 'Registró asistencia institucional (QR / Lista)',
        badgeColor: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-800',
      }
    }
    if (m === 'PATCH') {
      return {
        category: 'ASISTENCIA',
        action: 'Ajustó estado de asistencia o justificación',
        badgeColor: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-800',
      }
    }
  }
  // Secretaría / Estudiantes / RUDE
  if (cleanRoute.includes('/enrollments') || cleanRoute.includes('/students')) {
    if (cleanRoute.includes('/import')) {
      return {
        category: 'SECRETARÍA',
        action: 'Importación masiva oficial RUDE',
        badgeColor: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800',
      }
    }
    if (m === 'POST') {
      return {
        category: 'SECRETARÍA',
        action: 'Matriculó estudiante en curso lectivo',
        badgeColor: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800',
      }
    }
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'SECRETARÍA',
        action: 'Actualizó ficha de datos del estudiante',
        badgeColor: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800',
      }
    }
  }
  // Institución & Configuración RUE
  if (cleanRoute.includes('/institutions')) {
    return {
      category: 'INSTITUCIÓN',
      action: 'Modificó datos o turnos operativos RUE',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800',
    }
  }
  // Usuarios, Roles y Seguridad
  if (
    cleanRoute.includes('/users') ||
    cleanRoute.includes('/auth') ||
    cleanRoute.includes('/roles') ||
    cleanRoute.includes('/rbac')
  ) {
    if (m === 'POST') {
      return {
        category: 'SEGURIDAD & ROLES',
        action: 'Creó usuario o asignó rol en el sistema',
        badgeColor: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800',
      }
    }
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'SEGURIDAD & ROLES',
        action: 'Actualizó permisos RBAC o credenciales de usuario',
        badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800',
      }
    }
    if (m === 'DELETE') {
      return {
        category: 'SEGURIDAD & ROLES',
        action: 'Revocó acceso o eliminó cuenta',
        badgeColor: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800',
      }
    }
  }
  // Aulas & Espacios Físicos
  if (cleanRoute.includes('/classrooms') || cleanRoute.includes('/physical-spaces')) {
    if (m === 'POST') {
      return {
        category: 'INFRAESTRUCTURA',
        action: 'Registró nueva aula o espacio físico',
        badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-400 dark:border-cyan-800',
      }
    }
    if (m === 'PATCH' || m === 'PUT') {
      return {
        category: 'INFRAESTRUCTURA',
        action: 'Modificó configuración de aula / espacio',
        badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-400 dark:border-cyan-800',
      }
    }
  }
  // Materias & Docencia
  if (cleanRoute.includes('/subjects') || cleanRoute.includes('/teacher-assignments')) {
    if (m === 'POST') {
      return {
        category: 'PLAN DOCENTE',
        action: 'Asignó materia o carga pedagógica a docente',
        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800',
      }
    }
    if (m === 'PATCH') {
      return {
        category: 'PLAN DOCENTE',
        action: 'Modificó asignación docente',
        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800',
      }
    }
  }
  // Regencia & Disciplina
  if (cleanRoute.includes('/discipline') || cleanRoute.includes('/citations')) {
    return {
      category: 'REGENCIA',
      action: 'Registro de citación a tutor o novedad de conducta',
      badgeColor: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-800',
    }
  }

  // Fallback amigable
  const actionName =
    m === 'POST'
      ? 'Creación de registro'
      : m === 'PATCH' || m === 'PUT'
      ? 'Actualización de registro'
      : m === 'DELETE'
      ? 'Eliminación de registro'
      : 'Operación del sistema'

  return {
    category: 'SISTEMA',
    action: actionName,
    badgeColor: 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-uecg-surface dark:text-uecg-text dark:border-uecg-line-strong',
  }
}
