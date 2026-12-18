import { MetricValue } from '@/shared/ui'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileEdit,
  Gavel,
  GraduationCap,
  UserCheck,
  type LucideIcon,
} from 'lucide-react'
import type { GlobalStats } from '../types/dashboard.types'

interface Props {
  stats: GlobalStats | undefined
  isLoading: boolean
}

interface PendingItem {
  label: string
  hint: string
  count: number
  to: '/enrollments' | '/data-updates' | '/grades' | '/discipline' | '/attendance'
  icon: LucideIcon
}

export function DirectorPendingPanel({ stats, isLoading }: Props) {
  const p = stats?.pending
  const att = stats?.today?.attendance

  const items: PendingItem[] = [
    {
      label: 'Inscripciones en revisión',
      hint: 'Esperan validación SIE',
      count: p?.enrollmentsInReview ?? 0,
      to: '/enrollments',
      icon: ClipboardList,
    },
    {
      label: 'Actualizaciones de datos',
      hint: 'Solicitudes de familias',
      count: p?.dataUpdates ?? 0,
      to: '/data-updates',
      icon: FileEdit,
    },
    {
      label: 'Cambios de calificación',
      hint: 'Autorización de Dirección',
      count: p?.gradeChanges ?? 0,
      to: '/grades',
      icon: GraduationCap,
    },
    {
      label: 'Citaciones activas',
      hint: 'Disciplina y padres',
      count: p?.citations ?? 0,
      to: '/discipline',
      icon: Gavel,
    },
    {
      label: 'Justificaciones',
      hint: 'Faltas por revisar',
      count: p?.justifications ?? 0,
      to: '/attendance',
      icon: UserCheck,
    },
  ]

  const total = items.reduce((a, i) => a + i.count, 0)

  return (
    <div className="border border-uecg-line bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-uecg-line px-5 py-3">
        <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
          Pendientes de Dirección
        </h3>
        {isLoading ? null : total === 0 ? (
          <span className="flex items-center gap-1 text-micro tabular-nums font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" /> Todo al día
          </span>
        ) : (
          <span className="text-micro tabular-nums font-bold uppercase text-amber-700 bg-amber-50 px-2 py-0.5 border border-amber-200">
            {total} por resolver
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 divide-x divide-y lg:divide-y-0 divide-uecg-line">
        {items.map((item) => {
          const Icon = item.icon
          const active = item.count > 0
          return (
            <Link
              key={item.label}
              to={item.to}
              className="group flex flex-col gap-1 p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <Icon
                  className={`w-4 h-4 ${active ? 'text-amber-600' : 'text-uecg-gray'}`}
                />
                <ArrowRight className="w-3 h-3 text-uecg-gray opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <span
                className={`text-2xl font-black tabular-nums ${active ? 'text-uecg-text' : 'text-uecg-gray'}`}
              >
                {isLoading ? '–' : <MetricValue value={item.count} />}
              </span>
              <span className="text-micro font-black uppercase tracking-wider text-uecg-text leading-tight">
                {item.label}
              </span>
              <span className="text-micro text-uecg-gray">{item.hint}</span>
            </Link>
          )
        })}
      </div>

      {att && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-uecg-line bg-gray-50/50 px-5 py-2.5 text-micro text-uecg-gray">
          <span className="font-black uppercase tracking-widest text-uecg-text">
            Hoy
          </span>
          <span>
            Asistencia:{' '}
            <b className="text-uecg-text">
              {att.rate === null ? 'sin registros' : `${att.rate}%`}
            </b>
          </span>
          <span>Presentes {att.present}</span>
          <span>Atrasos {att.late}</span>
          <span>Faltas {att.absent}</span>
          {!!att.partial && <span>Parciales {att.partial}</span>}
          <span>Salidas anticipadas {stats?.today?.departures ?? 0}</span>
        </div>
      )}
    </div>
  )
}
