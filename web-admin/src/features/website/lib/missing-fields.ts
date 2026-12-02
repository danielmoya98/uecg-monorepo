import type { FieldDef } from '../components/list-editor'

/** Campos obligatorios vacíos, para avisar antes de enviar. */
export function missingFields<T>(items: T[], fields: FieldDef<T>[]): string | null {
  for (let i = 0; i < items.length; i++) {
    const f = fields.find((f) => !f.optional && !String(items[i][f.name] ?? '').trim())
    if (f) return `Completa «${f.label}» en el elemento ${i + 1}.`
  }
  return null
}
