import { SystemPermissions as P } from './permissions.constant';

/**
 * Versión de los permisos por defecto. Súbela cuando agregues permisos nuevos
 * a un rol fundacional: en el próximo arranque se AGREGAN a los roles ya
 * existentes (nunca se quitan los que el administrador haya ajustado).
 */
export const ROLE_DEFAULTS_VERSION = 5;

export interface RoleDefault {
  name: string;
  description: string;
  /** Rol fundacional activo en la institución (no se elimina). */
  isSystem: boolean;
  /** Plantilla para roles futuros: no está activa hoy. */
  isTemplate: boolean;
  /** 'ALL' = todo el catálogo (SUPER_ADMIN). */
  permissions: P[] | 'ALL';
}

/** Permisos de Dirección: absorbe hoy las funciones de Secretaría y Regencia. */
const DIRECTOR_PERMISSIONS: P[] = [
  P.MANAGE_ALL_ACADEMIC_YEAR,
  P.READ_ALL_DASHBOARD,
  P.READ_ALL_STUDENT,
  P.UPDATE_ALL_STUDENT,
  P.READ_ALL_ENROLLMENT,
  P.WRITE_ANY_ENROLLMENT,
  P.READ_ALL_ATTENDANCE,
  P.MANAGE_ALL_ATTENDANCE,
  P.READ_ALL_GRADE,
  P.MANAGE_ALL_TIMETABLE,
  P.CREATE_ANY_IDENTITY,
  P.MANAGE_ALL_CLASSROOM,
  P.MANAGE_ALL_SUBJECT,
  P.MANAGE_ALL_TEACHER_ASSIGNMENT,
  P.MANAGE_ALL_PHYSICAL_SPACE,
  P.MANAGE_ALL_USER,
  P.MANAGE_ALL_INSTITUTION,
  P.READ_ALL_AUDIT,
  // Funciones de Regencia que hoy asume Dirección
  P.MANAGE_ALL_DISCIPLINE,
  P.READ_ALL_DISCIPLINE,
  P.MANAGE_ALL_CITATION,
  P.READ_ALL_CITATION,
  // Cierre de gestión
  P.MANAGE_ALL_ANNUAL_CLOSURE,
  P.READ_ALL_ANNUAL_CLOSURE,
  // Salidas, prórrogas y cambios de nota
  P.READ_ALL_DEPARTURE,
  P.CREATE_ANY_DEPARTURE,
  P.MANAGE_ALL_DEPARTURE,
  P.MANAGE_ALL_GRADE_EXTENSION,
  P.MANAGE_ALL_GRADE_CHANGE,
  P.MANAGE_ALL_NOTICE,
  P.MANAGE_ALL_GUARDIAN_LINK,
  P.MANAGE_ALL_CALENDAR_SEASON,
  // Sitio web público (landing)
  P.MANAGE_ALL_WEBSITE,
];

export const ROLE_DEFAULTS: RoleDefault[] = [
  {
    name: 'SUPER_ADMIN',
    description: 'Administrador Supremo del Sistema (Root)',
    isSystem: true,
    isTemplate: false,
    permissions: 'ALL',
  },
  {
    name: 'DIRECTOR',
    description: 'Dirección: máxima autoridad pedagógica y administrativa (incluye secretaría y regencia)',
    isSystem: true,
    isTemplate: false,
    permissions: DIRECTOR_PERMISSIONS,
  },
  {
    name: 'PORTERO',
    description: 'Portería: verificación de QR y registro de salidas escolares (app móvil)',
    isSystem: true,
    isTemplate: false,
    permissions: [P.CREATE_ANY_DEPARTURE, P.READ_ALL_DEPARTURE],
  },
  {
    name: 'DOCENTE',
    description: 'Plantel Docente (acceso web y móvil)',
    isSystem: true,
    isTemplate: false,
    permissions: [
      P.READ_OWN_DASHBOARD,
      P.READ_OWN_STUDENT,
      P.READ_OWN_ENROLLMENT,
      P.CREATE_OWN_ATTENDANCE,
      P.UPDATE_OWN_GRADE,
      P.READ_OWN_TIMETABLE,
    ],
  },
  {
    name: 'ESTUDIANTE',
    description: 'Estudiante Regular (consulta de calificaciones, boletines y horarios)',
    isSystem: true,
    isTemplate: false,
    permissions: [P.READ_OWN_STUDENT, P.READ_OWN_GRADE, P.READ_OWN_TIMETABLE],
  },
  {
    name: 'PADRE',
    description: 'Padre de familia o tutor (app móvil)',
    isSystem: true,
    isTemplate: false,
    permissions: [P.READ_OWN_GUARDIAN],
  },
  // ── Plantillas para el futuro (no activas hoy) ────────────────────────────
  {
    name: 'SECRETARIA',
    description: 'Plantilla: Secretaría Académica y Kárdex (inscripciones, RUDE, certificados, carnets)',
    isSystem: false,
    isTemplate: true,
    permissions: [
      P.READ_ALL_DASHBOARD,
      P.READ_ALL_STUDENT,
      P.UPDATE_ALL_STUDENT,
      P.READ_ALL_ENROLLMENT,
      P.WRITE_ANY_ENROLLMENT,
      P.CREATE_ANY_IDENTITY,
      P.READ_ALL_GRADE,
      P.MANAGE_ALL_CALENDAR_SEASON,
      P.MANAGE_ALL_WEBSITE,
    ],
  },
  {
    name: 'REGENTE',
    description: 'Plantilla: Regencia y control disciplinario (asistencias, atrasos, licencias, citaciones)',
    isSystem: false,
    isTemplate: true,
    permissions: [
      P.READ_ALL_DASHBOARD,
      P.READ_ALL_STUDENT,
      P.READ_ALL_ATTENDANCE,
      P.MANAGE_ALL_ATTENDANCE,
      P.MANAGE_ALL_DISCIPLINE,
      P.READ_ALL_DISCIPLINE,
      P.MANAGE_ALL_CITATION,
      P.READ_ALL_CITATION,
      P.READ_ALL_DEPARTURE,
      P.CREATE_ANY_DEPARTURE,
    ],
  },
];

export const ROLE_DEFAULTS_BY_NAME = new Map(ROLE_DEFAULTS.map((r) => [r.name, r]));

/** Resuelve los permisos por defecto de un rol a IDs de la tabla de permisos. */
export function resolveDefaultPermissionIds(
  def: RoleDefault,
  all: { id: string; action: string; subject: string }[],
): string[] {
  if (def.permissions === 'ALL') return all.map((p) => p.id);
  const wanted = new Set<string>(def.permissions);
  return all
    .filter((p) => wanted.has(`${p.action}:${p.subject}`))
    .map((p) => p.id);
}
