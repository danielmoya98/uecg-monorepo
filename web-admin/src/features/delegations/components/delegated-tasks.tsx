import { Link } from '@tanstack/react-router'
import { ArrowRight, KeyRound } from 'lucide-react'
import type { ActiveDelegation } from '@/features/auth/types/auth.types'
import { lastDayLabel } from '../lib/delegation-rules'

/** Inicio de quien no tiene panel propio (p. ej. un padre): sus tareas delegadas. */
export function DelegatedTasks({ tasks }: { tasks: ActiveDelegation[] }) {
  return (
    <section aria-labelledby="delegated-tasks" className="flex flex-col gap-4">
      <div>
        <h2 id="delegated-tasks" className="text-lg font-black text-uecg-text">
          Tus tareas en el panel
        </h2>
        <p className="mt-1 text-caption text-uecg-gray">
          Dirección te las encargó por unos días. Para lo demás, sigue usando la aplicación móvil.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tasks.map((t) => (
          <li key={t.id}>
            <Link
              to={t.link as never}
              className="group flex h-full items-center gap-4 border border-uecg-line bg-uecg-card p-5 transition-colors hover:border-uecg-blue"
            >
              <KeyRound className="h-6 w-6 shrink-0 text-uecg-blue" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-uecg-text">{t.label}</span>
                <span className="block text-caption text-uecg-gray">Hasta el {lastDayLabel(t.expiresAt, true)}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-uecg-blue transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
