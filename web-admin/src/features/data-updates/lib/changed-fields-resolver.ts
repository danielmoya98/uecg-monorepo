import { get, type FieldErrors, type Resolver } from 'react-hook-form'
import { toNestErrors } from '@hookform/resolvers'
import { rudeSchema, type RudeFormValues } from '@/features/students/api/student.schema'

export interface ChangedFieldsContext {
  /** Lo que ya estaba en el expediente. */
  initial: RudeFormValues | null
}

/**
 * Valida solo lo que la familia cambió o agregó. El expediente puede tener datos antiguos
 * incompletos que no le toca corregir, y un campo en blanco no borra lo registrado.
 */
export const changedFieldsResolver: Resolver<RudeFormValues, ChangedFieldsContext> = (values, context, options) => {
  const parsed = rudeSchema.safeParse(values)
  const initial = context?.initial
  if (parsed.success || !initial) return { values, errors: {} }

  const knownGuardians = initial.guardians?.length ?? 0
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const path = issue.path.join('.')
    const isNewGuardian = issue.path[0] === 'guardians' && Number(issue.path[1]) >= knownGuardians
    const value = get(values, path)
    const changed = (value ?? '') !== (get(initial, path) ?? '')
    if (isNewGuardian || (changed && value !== '' && value != null)) {
      errors[path] ??= { type: issue.code ?? 'custom', message: issue.message }
    }
  }
  if (!Object.keys(errors).length) return { values, errors: {} }
  return { values: {}, errors: toNestErrors(errors, options) as FieldErrors<RudeFormValues> }
}
