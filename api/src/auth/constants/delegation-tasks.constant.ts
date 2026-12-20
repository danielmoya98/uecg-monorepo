import { SystemPermissions as P } from './permissions.constant';

/**
 * Tareas que Dirección puede delegar por unos días. Nunca van aquí el acceso total,
 * los roles, los usuarios, la institución ni la auditoría (lo exige la prueba).
 */
export interface DelegationTask {
  id: string;
  label: string;
  description: string;
  permissions: P[];
  /** Pantalla del panel donde se hace. */
  link: string;
  /** Se puede dar a un padre o madre: no muestra notas, faltas ni datos de otros estudiantes. */
  guardians: boolean;
}

export const DELEGATION_TASKS: DelegationTask[] = [
  {
    id: 'ENROLLMENTS',
    label: 'Revisar inscripciones',
    description: 'Ver, registrar, aprobar y rechazar inscripciones de todo el colegio.',
    permissions: [P.READ_ALL_ENROLLMENT, P.WRITE_ANY_ENROLLMENT],
    link: '/enrollments',
    guardians: false,
  },
  {
    id: 'NOTICES',
    label: 'Publicar avisos',
    description: 'Redactar y enviar avisos a la app de familias, estudiantes y personal.',
    permissions: [P.MANAGE_ALL_NOTICE],
    link: '/notices',
    guardians: false,
  },
  {
    id: 'ATTENDANCE',
    label: 'Asistencia y justificaciones',
    description: 'Ver la asistencia de todos los cursos y resolver las justificaciones.',
    permissions: [P.READ_ALL_ATTENDANCE, P.MANAGE_ALL_ATTENDANCE],
    link: '/attendance',
    guardians: false,
  },
  {
    id: 'WEBSITE',
    label: 'Editar el sitio web',
    description: 'Actualizar comunicados, actividades y contacto de la página pública.',
    permissions: [P.MANAGE_ALL_WEBSITE],
    link: '/website',
    guardians: true,
  },
];

export const MAX_DELEGATION_DAYS = 30;

/** Cuentas que nunca reciben tareas: el administrador ya puede todo y el estudiante no entra al panel. */
const NEVER_RECEIVE = ['SUPER_ADMIN', 'ESTUDIANTE'];

export const findDelegationTask = (id: string) => DELEGATION_TASKS.find((t) => t.id === id);

/** Nadie delega lo que no tiene. */
export const holdsTask = (permissions: string[], task: DelegationTask) =>
  permissions.includes(P.MANAGE_ALL) || task.permissions.every((p) => permissions.includes(p));

export const roleCanReceive = (role: string | undefined, task: DelegationTask) =>
  !!role && !NEVER_RECEIVE.includes(role) && (role !== 'PADRE' || task.guardians);
