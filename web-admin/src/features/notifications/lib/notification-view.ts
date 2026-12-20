import {
  AlertOctagon, AlertTriangle, Bell, BookOpen, CheckCircle2, ClipboardCheck, Clock, Info, Megaphone,
  Settings2, ShieldAlert, UserPlus, type LucideIcon,
} from 'lucide-react'
import type { NotificationCategory, SystemNotification, SystemNotificationType } from '../types/notifications.types'

export const TYPE_VIEW: Record<SystemNotificationType, { icon: LucideIcon; className: string }> = {
  INFO: { icon: Info, className: 'bg-uecg-surface text-uecg-gray border-uecg-line' },
  SUCCESS: { icon: CheckCircle2, className: 'bg-uecg-success-soft text-uecg-success border-uecg-success/25' },
  WARNING: { icon: AlertTriangle, className: 'bg-uecg-warning-soft text-uecg-warning border-uecg-warning/25' },
  CRITICAL: { icon: AlertOctagon, className: 'bg-uecg-danger-soft text-uecg-danger border-uecg-danger/25' },
  ACTION_REQUIRED: { icon: Clock, className: 'bg-uecg-surface-tint text-uecg-blue border-uecg-blue/25' },
}

export const CATEGORIES: { id: NotificationCategory; label: string; icon: LucideIcon }[] = [
  { id: 'ACADEMIC', label: 'Académico', icon: BookOpen },
  { id: 'ATTENDANCE', label: 'Asistencia', icon: ClipboardCheck },
  { id: 'ENROLLMENT', label: 'Inscripciones', icon: UserPlus },
  { id: 'DISCIPLINE', label: 'Regencia', icon: ShieldAlert },
  { id: 'NOTICE', label: 'Avisos', icon: Megaphone },
  { id: 'SYSTEM', label: 'Sistema', icon: Settings2 },
]
export const ALL_ICON = Bell
export const categoryLabel = (id?: string) => CATEGORIES.find((c) => c.id === id)?.label

export function relativeTime(iso: string, now = new Date()): string {
  const seconds = Math.floor((now.getTime() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'Hace un momento'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `Hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `Hace ${days} d`
  return new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const YMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' })
const LONG = new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const dayOf = (iso: string) => YMD.format(new Date(iso))

/** «Hoy», «Ayer» o «lunes, 14 de diciembre de 2026», en hora de Bolivia. */
export function dayTitle(iso: string, now = new Date()): string {
  const day = dayOf(iso)
  if (day === YMD.format(now)) return 'Hoy'
  if (day === YMD.format(new Date(now.getTime() - 86_400_000))) return 'Ayer'
  return LONG.format(new Date(iso))
}

/** Solo rutas del panel: un enlace externo o «javascript:» no se sigue. */
export const panelLink = (link?: string | null) => (link && /^\/(?![/\\])\S*$/.test(link) ? link : null)

export function downloadOf(n: SystemNotification): { endpoint: string; fileName: string } | null {
  const fileName = n.metadata?.fileName
  if (!fileName) return null
  if (n.metadata?.downloadEndpoint) return { endpoint: n.metadata.downloadEndpoint, fileName }
  const link = n.link ?? ''
  const title = n.title.toLowerCase()
  const module =
    link.includes('identity') || title.includes('carnet')
      ? 'identity'
      : link.includes('timetables') || title.includes('horario')
        ? 'timetables'
        : link.includes('reports') || title.includes('libreta')
          ? 'reports'
          : null
  return module ? { endpoint: `/${module}/export/zip/download/${fileName}`, fileName } : null
}

export interface NotificationGroup {
  /** Id de la más antigua del grupo: no cambia cuando llega otra igual. */
  key: string
  /** De la más nueva a la más antigua. */
  items: SystemNotification[]
}

/**
 * Junta los avisos repetidos del mismo día («Solicitud de Justificación» ×5). Las leídas y las
 * no leídas no se mezclan, y los archivos por descargar van siempre sueltos.
 */
export function groupNotifications(list: SystemNotification[]): NotificationGroup[] {
  const groups = new Map<string, SystemNotification[]>()
  for (const n of list) {
    const same = downloadOf(n) ? n.id : JSON.stringify([n.title, n.type, n.category, n.link, n.read, dayOf(n.createdAt)])
    const group = groups.get(same)
    if (group) group.push(n)
    else groups.set(same, [n])
  }
  return [...groups.values()].map((items) => ({ key: items[items.length - 1].id, items }))
}
