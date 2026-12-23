import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { Badge, Button, IconButton, Skeleton, SwissEmptyState, SwissSelect, SwissTextarea, confirm } from '@/shared/ui'
import { StudentObservationsService } from '../api/student-observations.service'
import type { Observation, ObservationKind, StudentObservations } from '../types/student-observations.types'

const MIN_TEXT = 5
const KINDS: { id: ObservationKind; label: string }[] = [
  { id: 'ACADEMIC', label: 'Académica' },
  { id: 'ATTITUDE', label: 'Actitud' },
  { id: 'SUPPORT', label: 'Apoyo dado' },
  { id: 'FAMILY', label: 'Conversación con la familia' },
]
const KIND_LABELS = Object.fromEntries(KINDS.map((k) => [k.id, k.label])) as Record<ObservationKind, string>
const AS_ADVISOR = { id: '', label: 'Como asesor del curso' }
const when = (iso: string) => new Date(iso).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

/** Observaciones de un estudiante: lista y, si le enseña o es su asesor, formulario. */
export function StudentObservationsPanel({ enrollmentId }: { enrollmentId: string }) {
  /** `new`, la que se corrige, o nada abierto. */
  const [editing, setEditing] = useState<Observation | 'new' | null>(null)
  const queryClient = useQueryClient()
  const queryKey = ['student-observations', enrollmentId]
  const { data, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => StudentObservationsService.list(enrollmentId),
  })
  const refresh = () => void queryClient.invalidateQueries({ queryKey })
  const remove = useMutation({
    mutationFn: StudentObservationsService.remove,
    onSuccess: () => toast.success('Observación borrada'),
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo borrar la observación.')),
    onSettled: refresh,
  })

  if (isError) return <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
  if (!data) return <Skeleton className="h-32" />

  const askRemove = async (id: string) => {
    if (await confirm({ title: '¿Borrar esta observación?', description: 'No se puede recuperar.', confirmLabel: 'Borrar observación', tone: 'danger' }))
      remove.mutate(id)
  }
  const close = () => {
    setEditing(null)
    refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      {data.canWrite && editing === null && (
        <Button variant="secondary" className="self-start" onClick={() => setEditing('new')}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Nueva observación
        </Button>
      )}
      {editing === 'new' && <ObservationForm enrollmentId={enrollmentId} data={data} onDone={close} />}

      {data.items.length === 0 ? (
        <p className="text-caption text-uecg-gray">
          {data.scope === 'ALL' ? 'Todavía no hay observaciones.' : 'Todavía no escribiste ninguna.'}
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {data.items.map((o) => (
            <li key={o.id} className="border border-uecg-line p-3">
              {editing !== null && editing !== 'new' && editing.id === o.id ? (
                <ObservationForm enrollmentId={enrollmentId} data={data} editing={o} onDone={close} />
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone="neutral">{KIND_LABELS[o.kind]}</Badge>
                    {o.canEdit && (
                      <div className="flex shrink-0 gap-1">
                        <IconButton label="Corregir observación" size="sm" disabled={editing !== null} onClick={() => setEditing(o)}>
                          <Pencil className="w-4 h-4" />
                        </IconButton>
                        <IconButton label="Borrar observación" size="sm" variant="danger" loading={remove.isPending && remove.variables === o.id} onClick={() => void askRemove(o.id)}>
                          <Trash2 className="w-4 h-4" />
                        </IconButton>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-line break-words text-xs text-uecg-text">{o.text}</p>
                  <p className="mt-1 text-caption text-uecg-gray">
                    {o.author} · {o.subject ?? 'Asesor del curso'} · {when(o.createdAt)} · Gestión {o.year}
                    {o.editedAt && ' · Corregida'}
                  </p>
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      <p className="text-caption leading-relaxed text-uecg-gray">
        {data.scope === 'ALL'
          ? 'La familia y el estudiante no las ven; cada docente ve solo las que escribió.'
          : 'Las ven tú, el asesor del curso y Dirección. La familia y el estudiante no.'}
        {!data.canWrite && data.scope === 'OWN' && ' Solo se escribe sobre estudiantes de tus materias en la gestión activa.'}
        {data.canWrite && ' Puedes corregir o borrar las tuyas durante 24 horas.'}
      </p>
    </div>
  )
}

interface FormProps {
  enrollmentId: string
  data: StudentObservations
  editing?: Observation
  onDone: () => void
}

function ObservationForm({ enrollmentId, data, editing, onDone }: FormProps) {
  const [kind, setKind] = useState<ObservationKind>(editing?.kind ?? 'ACADEMIC')
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? '')
  const [text, setText] = useState(editing?.text ?? '')
  const typed = text.trim()
  const changed = editing ? typed !== editing.text || kind !== editing.kind : typed !== ''
  const save = useMutation({
    mutationFn: () =>
      editing
        ? StudentObservationsService.update(editing.id, { kind, text: typed })
        : StudentObservationsService.create(enrollmentId, { kind, text: typed, ...(subjectId && { subjectId }) }),
    onSuccess: () => {
      toast.success(editing ? 'Observación corregida' : 'Observación guardada')
      onDone()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo guardar la observación.')),
  })
  useUnsavedChanges(changed && !save.isPending && !save.isSuccess, { label: 'la observación' })

  const subjects = [...data.subjects.map((s) => ({ id: s.id, label: s.name })), ...(data.isAdvisor ? [AS_ADVISOR] : [])]
  const fieldId = `observation-${editing?.id ?? 'new'}`
  return (
    <div className={editing ? 'flex flex-col gap-3' : 'flex flex-col gap-3 border border-uecg-line bg-uecg-surface p-3'}>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
        <SwissSelect value={kind} onChange={(v) => setKind(v as ObservationKind)} options={KINDS} placeholder="Tipo" />
        {!editing && subjects.length > 1 && (
          <SwissSelect value={subjectId} onChange={setSubjectId} options={subjects} placeholder="Materia" />
        )}
      </div>
      <div>
        <label htmlFor={fieldId} className="label-swiss">Qué observaste</label>
        <SwissTextarea
          id={fieldId}
          rows={4}
          maxLength={500}
          showCount
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ej.: No entregó dos tareas seguidas; se quedó en el recreo a terminarlas."
        />
        <p className="mt-1 text-caption leading-relaxed text-uecg-gray">
          Escribe solo hechos que viste, sin diagnósticos ni opiniones. Una falta de conducta se reporta en Regencia, no aquí.
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onDone} disabled={save.isPending}>Cancelar</Button>
        <Button size="sm" onClick={() => save.mutate()} loading={save.isPending} disabled={typed.length < MIN_TEXT || !changed}>
          {editing ? 'Guardar corrección' : 'Guardar observación'}
        </Button>
      </div>
    </div>
  )
}
