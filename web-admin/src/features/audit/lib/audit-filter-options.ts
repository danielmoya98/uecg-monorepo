export const METHODS = [
  { id: 'ALL', label: 'Todos los métodos' },
  { id: 'POST', label: 'POST · Crear' },
  { id: 'PATCH', label: 'PATCH · Editar' },
  { id: 'PUT', label: 'PUT · Reemplazar' },
  { id: 'DELETE', label: 'DELETE · Eliminar' },
]

export const RESULTS = [
  { id: 'ALL', label: 'Cualquier resultado' },
  { id: 'SUCCESS', label: 'Exitosas' },
  { id: 'ERROR', label: 'Con error' },
]

export const CHANGES = [
  { id: 'ALL', label: 'Con o sin cambios' },
  { id: 'yes', label: 'Solo con cambios de datos' },
]

export type AuditFilterKey = 'changes' | 'category' | 'userId' | 'role' | 'method' | 'result' | 'from' | 'to'
