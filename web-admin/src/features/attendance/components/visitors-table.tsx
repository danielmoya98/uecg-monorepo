import { useId, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DoorOpen, LogOut, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Dialog, Skeleton, SwissEmptyState, SwissTableContainer, type BadgeTone } from '@/shared/ui'
import { apiErrorMessage } from '@/shared/api/api-error'
import { VisitorsService, type Visitor } from '../api/visitors.service'

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/La_Paz' })

const STATUS: Record<Visitor['status'], { label: string; tone: BadgeTone }> = {
  INSIDE: { label: 'Adentro', tone: 'warning' },
  LEFT: { label: 'Salió', tone: 'success' },
  NO_EXIT: { label: 'Sin salida marcada', tone: 'neutral' },
}

/** Visitantes del día. Los registra el portero en la app o quien atienda la portería aquí. */
export function VisitorsTable({ date, isToday, canRecord }: { date: string; isToday: boolean; canRecord: boolean }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const query = useQuery({ queryKey: ['porteria', 'visitors', date], queryFn: () => VisitorsService.list(date) })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['porteria', 'visitors'] })
  const exit = useMutation({
    mutationFn: (v: Visitor) => VisitorsService.exit(v.id),
    onSuccess: (_, v) => {
      toast.success(`Salida registrada: ${v.fullName}.`)
      void refresh()
    },
    onError: (e) => {
      toast.error(apiErrorMessage(e, 'No se pudo registrar la salida.'))
      void refresh()
    },
  })

  if (query.isError)
    return (
      <SwissEmptyState
        variant="error"
        className="m-6"
        description={apiErrorMessage(query.error, 'No se pudieron cargar los visitantes.')}
        action={{ label: 'Reintentar', onClick: () => void query.refetch() }}
      />
    )
  if (!query.data) return <Skeleton className="m-4 h-40" />
  const { items, inside, total } = query.data

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-uecg-line p-4">
        <p className="text-caption font-bold text-uecg-text">
          {total} {total === 1 ? 'visitante' : 'visitantes'}
          {isToday && ` · ${inside} adentro ahora`}
        </p>
        {isToday && canRecord && (
          <Button variant="primary" size="sm" leftIcon={<UserPlus className="h-3.5 w-3.5" />} onClick={() => setAdding(true)}>
            Registrar visitante
          </Button>
        )}
      </div>
      {items.length === 0 ? (
        <SwissEmptyState icon={DoorOpen} title="Sin visitantes" description="No se registraron visitantes en el día seleccionado." className="m-6" />
      ) : (
        <SwissTableContainer flush>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-uecg-line bg-uecg-surface text-micro font-black uppercase tracking-wider text-uecg-gray">
              <tr>
                <th className="px-4 py-3">Entrada</th>
                <th className="px-4 py-3">Visitante</th>
                <th className="px-4 py-3">A quién visita</th>
                <th className="px-4 py-3">Salida</th>
                <th className="px-4 py-3">Registró</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-uecg-line font-medium text-uecg-text">
              {items.map((v) => (
                <tr key={v.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-bold tabular-nums">{timeOf(v.enteredAt)}</td>
                  <td className="px-4 py-3">
                    <div className="break-words font-black">{v.fullName}</div>
                    <div className="text-micro text-uecg-gray">{v.ci ? `C.I. ${v.ci}` : 'Sin C.I.'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="break-words font-bold">{v.visiting}</div>
                    {v.reason && <div className="break-words text-micro text-uecg-gray">{v.reason}</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-2">
                      {v.exitedAt && <span className="font-bold tabular-nums">{timeOf(v.exitedAt)}</span>}
                      <Badge tone={STATUS[v.status].tone}>{STATUS[v.status].label}</Badge>
                      {v.status === 'INSIDE' && canRecord && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={exit.isPending}
                          aria-label={`Marcar la salida de ${v.fullName}`}
                          leftIcon={<LogOut className="h-3.5 w-3.5" />}
                          onClick={() => exit.mutate(v)}
                        >
                          Marcar salida
                        </Button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-caption">
                    {v.registeredBy ?? '—'}
                    {v.exitBy && v.exitBy !== v.registeredBy && <div className="text-micro text-uecg-gray">Salida: {v.exitBy}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SwissTableContainer>
      )}
      {adding && (
        <VisitorDialog
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            void refresh()
          }}
        />
      )}
    </div>
  )
}

function VisitorDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const id = useId()
  const [form, setForm] = useState({ fullName: '', ci: '', visiting: '', reason: '' })
  const save = useMutation({
    mutationFn: () =>
      VisitorsService.create({
        fullName: form.fullName.trim(),
        visiting: form.visiting.trim(),
        ci: form.ci.trim() || undefined,
        reason: form.reason.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Ingreso registrado.')
      onSaved()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!save.isPending) save.mutate()
  }
  const field = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="label-swiss">{label}</label>
      <input
        id={`${id}-${key}`}
        className="uecg-field w-full"
        autoComplete="off"
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        {...props}
      />
    </div>
  )

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} busy={save.isPending} icon={<UserPlus className="h-4 w-4" />} title="Registrar visitante" description="La hora de entrada es la de este momento.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {field('fullName', 'Nombre completo', { required: true, minLength: 3, maxLength: 100, autoFocus: true })}
        {field('ci', 'C.I. (opcional)', { minLength: 4, maxLength: 20 })}
        {field('visiting', 'A quién visita', { required: true, minLength: 2, maxLength: 100, placeholder: 'Ej. Dirección, Prof. Quispe' })}
        {field('reason', 'Motivo (opcional)', { maxLength: 200 })}
        {save.isError && (
          <p role="alert" className="text-caption font-bold text-uecg-danger">
            {apiErrorMessage(save.error, 'No se pudo registrar al visitante.')}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={save.isPending} onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={save.isPending}>Registrar ingreso</Button>
        </div>
      </form>
    </Dialog>
  )
}
