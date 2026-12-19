import type { DataUpdateDiff, DataUpdateRequest } from '../types/data-updates.types'

/** Huella de los cambios mostrados: si el tutor reenvía el formulario, ya no coincide. */
export const diffSignature = (diff: Pick<DataUpdateDiff, 'sections' | 'guardians'>) =>
  JSON.stringify([diff.sections, diff.guardians])

export const requestName = (request: DataUpdateRequest) => {
  const s = request.enrollment?.student
  return [s?.lastNamePaterno, s?.lastNameMaterno, s?.names].filter(Boolean).join(' ') || 'Estudiante'
}
