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

export type AuditFilterKey = 'category' | 'userId' | 'role' | 'method' | 'result' | 'from' | 'to'
