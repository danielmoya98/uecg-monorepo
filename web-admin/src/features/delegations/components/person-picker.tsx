import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { UsersService } from '@/features/users/api/users.service'
import { roleLabel } from '@/shared/constants/role-labels'
import { useDebounce } from '@/shared/hooks'
import { IconButton, Spinner, SwissSearchInput } from '@/shared/ui'
import { canReceiveTasks } from '../lib/delegation-rules'

export interface DelegateTo {
  id: string
  name: string
  role: string
}

interface Props {
  value: DelegateTo | null
  onChange: (person: DelegateTo | null) => void
  currentUserId?: string
}

/** Busca una cuenta activa que pueda recibir tareas (ni la propia, ni Super Admin, ni estudiantes). */
export function PersonPicker({ value, onChange, currentUserId }: Props) {
  const [search, setSearch] = useState('')
  const q = useDebounce(search.trim(), 300)
  const { data, isFetching, isError } = useQuery({
    queryKey: ['users', 'delegate-search', q],
    queryFn: () => UsersService.getAll(1, 20, q, undefined, 'ACTIVE'),
    enabled: !value && q.length >= 2,
  })

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 border border-uecg-line bg-uecg-surface px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-caption font-bold text-uecg-text">{value.name}</p>
          <p className="text-micro text-uecg-gray">{roleLabel(value.role)}</p>
        </div>
        <IconButton label="Cambiar persona" size="xs" onClick={() => onChange(null)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
    )
  }

  const people = (data?.data ?? [])
    .map((u) => ({ id: u.id, name: u.fullName, role: u.role }))
    .filter((u) => u.id !== currentUserId && canReceiveTasks(u.role))

  return (
    <div className="flex flex-col gap-2">
      <SwissSearchInput value={search} onChange={setSearch} placeholder="Buscar por nombre o correo..." hotkeyHint="" />
      {q.length >= 2 && (
        <div className="max-h-44 overflow-y-auto border border-uecg-line bg-uecg-card">
          {isFetching ? (
            <p className="flex items-center justify-center gap-2 p-4 text-caption text-uecg-gray">
              <Spinner size="sm" label="" /> Buscando…
            </p>
          ) : isError ? (
            <p className="p-4 text-center text-caption text-uecg-danger">No se pudo buscar. Intenta de nuevo.</p>
          ) : people.length === 0 ? (
            <p className="p-4 text-center text-caption text-uecg-gray">Nadie con ese nombre puede recibir tareas.</p>
          ) : (
            <ul className="divide-y divide-uecg-line">
              {people.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onChange(p)}
                    className="w-full cursor-pointer px-3 py-2 text-left transition-colors hover:bg-uecg-surface"
                  >
                    <span className="block text-caption font-bold text-uecg-text">{p.name}</span>
                    <span className="block text-micro text-uecg-gray">{roleLabel(p.role)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
