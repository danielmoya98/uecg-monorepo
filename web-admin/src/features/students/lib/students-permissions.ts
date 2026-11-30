type Can = (action: string, subject: string) => boolean

/**
 * Permisos de Población Escolar, alineados con lo que exige la API:
 * inscribir/importar → write:any:Enrollment · boletines → read:all:Grade · carnet → create:any:Identity.
 * (Antes se pedían create:any:Student y read:any:Grade, que no existen: solo los veía manage:all:all.)
 */
export function studentsPagePermissions(can: Can) {
  const isAdmin = can('manage:all', 'all')
  const canCreateStudent = can('write:any', 'Enrollment') || isAdmin
  const canDownloadReports = can('read:all', 'Grade') || isAdmin
  return {
    canCreateStudent,
    canDownloadReports,
    capabilities: {
      identity: can('create:any', 'Identity') || isAdmin,
      manage: canCreateStudent,
      bulletin: canDownloadReports,
    },
  }
}
