import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import {
  Badge, Button, confirm, DateField, DrawerBody, DrawerShell, IconButton, Skeleton, SwissEmptyState, SwissFormSelect, SwissTextarea,
} from '@/shared/ui'
import { AgendaService } from '../api/agenda.service'
import type { AgendaItem, AgendaKind } from '../types/agenda.types'

const KINDS: { value: AgendaKind; label: string }[] = [
  { value: 'EXAM', label: 'Examen' },
  { value: 'TASK', label: 'Tarea' },
]
const EMPTY = { kind: 'EXAM' as AgendaKind, title: '', notes: '', date: '' }

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })

interface Props {
  isOpen: boolean
  onClose: () => void
  assignmentId: string
  /** Curso y materia. */
  label: string
}

/** Exámenes y tareas que el docente anota para un curso: los ven sus estudiantes y tutores. */
export function AgendaDrawer({ isOpen, onClose, assignmentId, label }: Props) {
  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Exámenes y tareas"
      kicker={label}
      icon={<CalendarClock className="w-5 h-5" />}
      maxWidth="max-w-[480px]"
    >
      <DrawerBody className="flex flex-col gap-6">
        {isOpen && <AssignmentAgendaPanel key={assignmentId} assignmentId={assignmentId} />}
      </DrawerBody>
    </DrawerShell>
  )
}

function AssignmentAgendaPanel({ assignmentId }: { assignmentId: string }) {
  const queryClient = useQueryClient()
  const queryKey = ['agenda', assignmentId]
  const [form, setForm] = useState(EMPTY)
  const { data, isError, refetch } = useQuery({ queryKey, queryFn: () => AgendaService.list(assignmentId) })
  const refresh = () => queryClient.invalidateQueries({ queryKey })

  const create = useMutation({
    mutationFn: () =>
      AgendaService.create(assignmentId, {
        kind: form.kind,
        title: form.title.trim(),
        date: form.date,
        ...(form.notes.trim() && { notes: form.notes.trim() }),
      }),
    onSuccess: () => {
      toast.success('Anotado. Se avisó al curso.')
      setForm(EMPTY)
      void refresh()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo anotar.')),
  })
  const remove = useMutation({
    mutationFn: AgendaService.remove,
    onSuccess: () => {
      toast.success('Quitado de la agenda')
      void refresh()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo quitar.')),
  })
  useUnsavedChanges(!!(form.title || form.notes) && !create.isPending, { label: 'la anotación' })

  const handleRemove = async (item: AgendaItem) => {
    const ok = await confirm({
      title: `¿Quitar «${item.title}»?`,
      description: 'Deja de verse en la agenda y no se recordará. No se avisa al curso que se quitó.',
      confirmLabel: 'Quitar',
      tone: 'danger',
    })
    if (ok) remove.mutate(item.id)
  }

  if (isError) return <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
  if (!data) return <Skeleton className="h-64" />

  const canSubmit = form.title.trim().length >= 3 && !!form.date
  return (
    <>
      {data.canWrite ? (
        <form
          className="flex flex-col gap-4 border border-uecg-line p-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSubmit && !create.isPending) create.mutate()
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="agenda-kind" className="label-swiss block">Qué es</label>
              <SwissFormSelect
                id="agenda-kind"
                options={KINDS}
                searchable={false}
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as AgendaKind })}
              />
            </div>
            <div>
              <label htmlFor="agenda-date" className="label-swiss block">Fecha</label>
              <DateField
                id="agenda-date"
                min={today()}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                wrapperClassName="w-full"
              />
            </div>
          </div>
          <div>
            <label htmlFor="agenda-title" className="label-swiss block">Tema</label>
            <input
              id="agenda-title"
              className="uecg-field w-full"
              maxLength={100}
              placeholder="Ej. Movimiento rectilíneo"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="agenda-notes" className="label-swiss block">Qué estudiar o traer (opcional)</label>
            <SwissTextarea
              id="agenda-notes"
              rows={3}
              maxLength={300}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          {data.isNotebookMode && form.kind === 'TASK' && (
            <p className="text-caption text-uecg-gray">
              Si la tarea lleva nota, créala en el Cuaderno Pedagógico: aparece sola en la agenda.
            </p>
          )}
          <Button type="submit" loading={create.isPending} loadingText="Anotando…" disabled={!canSubmit}>
            Anotar y avisar al curso
          </Button>
        </form>
      ) : (
        <p className="border border-uecg-line p-3 text-caption text-uecg-gray">Solo lectura: ahora no puedes anotar en esta materia.</p>
      )}

      <section aria-labelledby="agenda-upcoming">
        <h3 id="agenda-upcoming" className="label-swiss">Lo que viene ({data.items.length})</h3>
        {data.items.length === 0 ? (
          <p className="py-6 text-center text-caption text-uecg-gray">Todavía no hay nada anotado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 border border-uecg-line p-3">
                <div className="min-w-0">
                  <Badge tone={item.kind === 'EXAM' ? 'warning' : 'info'}>{item.kind === 'EXAM' ? 'Examen' : 'Tarea'}</Badge>
                  <p className="mt-1 break-words text-xs font-bold text-uecg-text">{item.title}</p>
                  <p className="text-caption text-uecg-gray first-letter:uppercase">{formatDate(item.date)}</p>
                  {item.notes && <p className="mt-1 whitespace-pre-line break-words text-caption text-uecg-text">{item.notes}</p>}
                </div>
                {data.canWrite && (
                  <IconButton label={`Quitar ${item.title}`} variant="danger" size="sm" disabled={remove.isPending} onClick={() => void handleRemove(item)}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-caption leading-relaxed text-uecg-gray">
        Lo ven en la app los estudiantes del curso y sus tutores. Se avisa a los estudiantes al anotarlo, y a todos el día anterior.
      </p>
    </>
  )
}
