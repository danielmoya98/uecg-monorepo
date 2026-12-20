import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { apiErrorMessage } from '@/shared/api/api-error'
import { Button, DateField, Dialog, Skeleton, SwissTextarea } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { useCreateDelegation, useDelegationTasks } from '../hooks/use-delegations'
import { addDays, todayYmd } from '../lib/delegation-rules'
import { PersonPicker, type DelegateTo } from './person-picker'

export type { DelegateTo }

interface Props {
  open: boolean
  /** Persona ya elegida desde su fila; `null` para buscarla. */
  to: DelegateTo | null
  currentUserId?: string
  onClose: () => void
  onDone?: () => void
}

const FORM_ID = 'delegate-task-form'

/** «Delegar tarea»: a quién, qué, desde y hasta cuándo, y por qué. */
export function DelegateTaskDialog({ open, to, currentUserId, onClose, onDone }: Props) {
  const create = useCreateDelegation()
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Delegar tarea"
      description="La persona la hará con su propia cuenta y solo en esas fechas. Vence sola y puedes quitarla cuando quieras."
      icon={<KeyRound className="h-4 w-4" />}
      size="lg"
      busy={create.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} loading={create.isPending} loadingText="Delegando…">
            Delegar tarea
          </Button>
        </>
      }
    >
      {open && (
        <DelegateForm
          to={to}
          currentUserId={currentUserId}
          create={create}
          onSaved={() => {
            onClose()
            onDone?.()
          }}
        />
      )}
    </Dialog>
  )
}

interface FormProps {
  to: DelegateTo | null
  currentUserId?: string
  create: ReturnType<typeof useCreateDelegation>
  onSaved: () => void
}

function DelegateForm({ to, currentUserId, create, onSaved }: FormProps) {
  const today = todayYmd()
  const [person, setPerson] = useState(to)
  const [task, setTask] = useState('')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(addDays(today, 6))
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const { data, isPending, isError } = useDelegationTasks(true)

  const maxDays = data?.maxDays ?? 30
  const lastDay = startDate ? addDays(startDate, maxDays - 1) : undefined
  // Un padre solo recibe tareas que no muestran datos de otros estudiantes.
  const tasks = (data?.tasks ?? []).filter((t) => person?.role !== 'PADRE' || t.guardians)
  const chosen = tasks.find((t) => t.id === task)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const problem = !person
      ? 'Elige a una persona.'
      : !chosen
        ? 'Elige una tarea.'
        : !startDate || !endDate
          ? 'Completa las dos fechas.'
          : startDate < today
            ? 'La fecha de inicio ya pasó.'
            : endDate < startDate
              ? 'La fecha de fin es anterior a la de inicio.'
              : lastDay && endDate > lastDay
                ? `Una tarea se delega por ${maxDays} días como máximo.`
                : reason.trim().length < 5
                  ? 'Escribe el motivo (al menos 5 letras).'
                  : ''
    setError(problem)
    if (problem || !person || !chosen) return
    create.mutate(
      { userId: person.id, task: chosen.id, startDate, endDate, reason: reason.trim() },
      { onSuccess: onSaved, onError: (err) => setError(apiErrorMessage(err, 'No se pudo delegar la tarea.')) },
    )
  }

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div role="group" aria-labelledby="delegate-person">
        <p id="delegate-person" className="label-swiss">
          Persona
        </p>
        <PersonPicker value={person} onChange={setPerson} currentUserId={currentUserId} />
      </div>

      <fieldset>
        <legend className="label-swiss">Tarea</legend>
        {isPending ? (
          <Skeleton className="h-28 w-full" />
        ) : isError ? (
          <p className="text-caption text-uecg-danger">No se pudieron cargar las tareas. Cierra e intenta de nuevo.</p>
        ) : tasks.length === 0 ? (
          <p className="text-caption text-uecg-gray">Tu rol no tiene tareas que pueda delegar.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {tasks.map((t) => (
              <label
                key={t.id}
                className={cn(
                  'flex cursor-pointer items-start gap-3 border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-uecg-blue',
                  task === t.id ? 'border-uecg-blue bg-uecg-surface-tint' : 'border-uecg-line hover:border-uecg-blue/50',
                )}
              >
                <input
                  type="radio"
                  name="delegate-task"
                  value={t.id}
                  checked={task === t.id}
                  onChange={() => setTask(t.id)}
                  className="mt-0.5 accent-uecg-blue"
                />
                <span>
                  <span className="block text-caption font-bold text-uecg-text">{t.label}</span>
                  <span className="block text-micro text-uecg-gray">{t.description}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        {person?.role === 'PADRE' && tasks.length > 0 && (
          <p className="mt-2 text-micro text-uecg-gray">
            A un padre o madre solo se le delegan tareas que no muestran datos de otros estudiantes.
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="delegate-start" className="label-swiss">
            Desde
          </label>
          <DateField id="delegate-start" value={startDate} min={today} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="delegate-end" className="label-swiss">
            Último día
          </label>
          <DateField
            id="delegate-end"
            value={endDate}
            min={startDate || today}
            max={lastDay}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <p className="text-micro text-uecg-gray sm:col-span-2">
          Vence al terminar el último día. Máximo {maxDays} días; si hace falta más, se vuelve a delegar.
        </p>
      </div>

      <div>
        <label htmlFor="delegate-reason" className="label-swiss">
          Motivo
        </label>
        <SwissTextarea
          id="delegate-reason"
          rows={2}
          maxLength={200}
          showCount
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ej.: Apoyo en la semana de inscripciones"
        />
      </div>

      {error && (
        <p role="alert" className="border border-uecg-danger/25 bg-uecg-danger-soft px-3 py-2 text-caption text-uecg-danger">
          {error}
        </p>
      )}
    </form>
  )
}
