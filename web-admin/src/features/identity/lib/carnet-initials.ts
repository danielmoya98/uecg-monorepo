/** Sin foto, el avatar lleva iniciales: "LQ" para Lucía Quispe (nombre + primer apellido). */
export function carnetInitials(student: { names?: string | null; lastNamePaterno?: string | null; lastNameMaterno?: string | null }) {
  const first = (student?.names ?? '').trim().charAt(0)
  const last = (student?.lastNamePaterno || student?.lastNameMaterno || '').trim().charAt(0)
  return `${first}${last}`.toUpperCase() || '?'
}
