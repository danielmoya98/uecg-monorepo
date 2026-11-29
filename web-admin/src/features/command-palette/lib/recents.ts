// Recientes del buscador: solo en este navegador y por usuario. Es una comodidad, no un
// dato del sistema: si el almacenamiento no está disponible, simplemente no hay recientes.
import type { PaletteItemKind } from '../model/types'

export interface RecentEntry {
  kind: PaletteItemKind
  id: string
  label: string
  sub?: string
  href: string
}

const MAX = 6
const keyFor = (userId?: string) => `uecg_palette_recents_${userId ?? 'anon'}`

export function readRecents(userId?: string): RecentEntry[] {
  try {
    const raw = localStorage.getItem(keyFor(userId))
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? (parsed as RecentEntry[]).filter((r) => r && r.id && r.href).slice(0, MAX) : []
  } catch {
    return []
  }
}

export function pushRecent(userId: string | undefined, entry: RecentEntry) {
  try {
    const next = [entry, ...readRecents(userId).filter((r) => !(r.kind === entry.kind && r.id === entry.id))].slice(0, MAX)
    localStorage.setItem(keyFor(userId), JSON.stringify(next))
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

export function clearRecents(userId?: string) {
  try {
    localStorage.removeItem(keyFor(userId))
  } catch {
    /* sin almacenamiento: se ignora */
  }
}
