/**
 * Nombre de cada rol como lo dice el colegio (DECISIONES_UX §13.3): nada de
 * `SUPER_ADMIN`, `ROOT` ni `GUEST` en pantalla. Un rol creado por el colegio
 * se muestra con su propio nombre, sin guiones bajos.
 */
export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Administrador del sistema',
  DIRECTOR: 'Director',
  SECRETARIA: 'Secretaría',
  REGENTE: 'Regencia',
  DOCENTE: 'Docente',
  PORTERO: 'Portería',
  PADRE: 'Padre de familia',
  ESTUDIANTE: 'Estudiante',
}

export function roleLabel(role?: string | null): string {
  if (!role) return 'Sin rol'
  return ROLE_LABELS[role] ?? role.replace(/_/g, ' ').toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase())
}
