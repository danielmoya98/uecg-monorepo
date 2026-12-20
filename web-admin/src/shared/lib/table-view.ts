import { create } from 'zustand'

/**
 * Cómo ve cada persona las tablas: columnas ocultas (por tabla) y espaciado (para todas).
 * Se guarda en el navegador por usuario, porque en el colegio se comparten computadoras.
 */
interface TableViews {
  dense: boolean
  hidden: Record<string, string[]>
}

const EMPTY: TableViews = { dense: false, hidden: {} }
const keyFor = (userId: string) => `uecg_tables_${userId}`

function read(userId: string): TableViews {
  try {
    const raw = JSON.parse(localStorage.getItem(keyFor(userId)) ?? 'null') as Partial<TableViews> | null
    const hidden = Object.fromEntries(
      Object.entries(raw?.hidden ?? {}).filter(([, v]) => Array.isArray(v) && v.every((c) => typeof c === 'string')),
    )
    return { dense: raw?.dense === true, hidden }
  } catch {
    return EMPTY
  }
}

interface TableViewState {
  users: Record<string, TableViews>
  update: (userId: string, patch: Partial<TableViews>) => void
}

const useStore = create<TableViewState>((set, get) => ({
  users: {},
  update: (userId, patch) => {
    const next = { ...(get().users[userId] ?? read(userId)), ...patch }
    try {
      localStorage.setItem(keyFor(userId), JSON.stringify(next))
    } catch {
      // sin almacenamiento: dura hasta recargar
    }
    set((s) => ({ users: { ...s.users, [userId]: next } }))
  },
}))

const saved = new Map<string, TableViews>()
/** Lo guardado se lee una vez por usuario; después manda el estado en memoria. */
function initial(userId: string) {
  if (!saved.has(userId)) saved.set(userId, read(userId))
  return saved.get(userId)!
}

const NONE: string[] = []

export function useTableView(userId: string, tableId: string) {
  const views = useStore((s) => s.users[userId]) ?? initial(userId)
  const update = useStore((s) => s.update)
  const hidden = views.hidden[tableId] ?? NONE
  const setHidden = (next: string[]) => update(userId, { hidden: { ...views.hidden, [tableId]: next } })
  return {
    dense: views.dense,
    hidden,
    setDense: (dense: boolean) => update(userId, { dense }),
    toggle: (column: string) =>
      setHidden(hidden.includes(column) ? hidden.filter((c) => c !== column) : [...hidden, column]),
    showAll: () => setHidden([]),
  }
}

export interface TableColumn {
  label: string
  /** Posición en la fila, desde 1 (para `:nth-child`). */
  position: number
}

const ACTIONS = /^(acci[oó]n|acciones|operaci[oó]n|operaciones)$/i

/**
 * Columnas que se pueden ocultar, leídas del encabezado. Nunca la casilla de selección, la
 * primera columna (dice de qué es la fila), las acciones ni las de `fixed`.
 */
export function hideableColumns(headers: string[], fixed: string[] = []): TableColumn[] {
  const named = headers
    .map((label, i) => ({ label: label.replace(/\s+/g, ' ').trim(), position: i + 1 }))
    .filter((c) => c.label)
  return named.slice(1).filter((c) => !ACTIONS.test(c.label) && !fixed.includes(c.label))
}
