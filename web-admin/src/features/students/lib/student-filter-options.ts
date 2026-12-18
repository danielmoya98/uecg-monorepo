import { shiftLabel } from '@/shared/lib/shift-label'

/** Opciones de los filtros de Población escolar; las etiquetas activas usan los mismos nombres. */
export const STATUS_OPTIONS = [
  { id: 'TODOS', label: 'Todos los estados' },
  { id: 'INSCRITO', label: 'Inscritos' },
  { id: 'REVISION_SIE', label: 'Revisión SIE' },
  { id: 'RETIRADO', label: 'Retirados' },
]
export const SHIFT_OPTIONS = [
  { id: '', label: 'Todos los turnos' },
  ...['MANANA', 'TARDE', 'NOCHE'].map((id) => ({ id, label: shiftLabel(id) })),
]
export const GENDER_OPTIONS = [
  { id: '', label: 'Todos los géneros' },
  { id: 'FEMENINO', label: 'Femenino' },
  { id: 'MASCULINO', label: 'Masculino' },
]
export const FOLDER_OPTIONS = [
  { id: '', label: 'Con o sin folder' },
  { id: 'delivered', label: 'Folder entregado' },
  { id: 'pending', label: 'Folder pendiente' },
]

export const levelLabel = (level: string) => level.charAt(0) + level.slice(1).toLowerCase()
export const optionLabel = (options: ReadonlyArray<{ id: string; label: string }>, id: string) =>
  options.find((o) => o.id === id)?.label ?? id
