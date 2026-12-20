import { Link, useRouteContext } from '@tanstack/react-router'
import { KeyRound } from 'lucide-react'
import { lastDayLabel } from '../lib/delegation-rules'

/** Franja fija para quien tiene tareas delegadas: cuáles son y hasta cuándo. */
export function DelegationBanner() {
  const { user } = useRouteContext({ from: '/_authenticated' })
  const tasks = user?.delegations ?? []
  if (!tasks.length) return null
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-uecg-info/25 bg-uecg-info-soft px-4 py-2 text-caption text-uecg-text sm:px-6 lg:px-8"
    >
      {tasks.map((t) => (
        <span key={t.id} className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 shrink-0 text-uecg-info" aria-hidden="true" />
          <span>
            Tarea delegada:{' '}
            <Link to={t.link as never} className="font-bold text-uecg-info underline underline-offset-2">
              {t.label}
            </Link>
            , hasta el {lastDayLabel(t.expiresAt, true)}
          </span>
        </span>
      ))}
    </div>
  )
}
