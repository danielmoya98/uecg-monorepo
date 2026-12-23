type Can = (action: string, subject: string) => boolean

/** Docentes y Dirección (igual que en la API); Secretaría y Regencia no. */
export const canSeeObservations = (can: Can) =>
  can('update:own', 'Grade') || can('manage:all', 'TeacherAssignment') || can('manage:all', 'all')
