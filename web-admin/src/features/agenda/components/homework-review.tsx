import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { leaveThen } from '@/shared/lib/unsaved-changes'
import { Badge, Button, DocumentButtons, Skeleton, SwissEmptyState, SwissTextarea } from '@/shared/ui'
import { AgendaService } from '../api/agenda.service'
import { formatMoment } from '../lib/format'
import type { HomeworkSubmission } from '../types/agenda.types'

/** Quién entregó una tarea, qué entregó y quién falta. */
export function HomeworkReview({ id, onBack }: { id: string; onBack: () => void }) {
  const queryClient = useQueryClient()
  const queryKey = ['homework-submissions', id]
  // Siempre lo último: el estudiante puede cambiar su entrega mientras se revisa.
  const { data, isError, refetch } = useQuery({ queryKey, queryFn: () => AgendaService.submissions(id), staleTime: 0 })
  const refresh = () => void queryClient.invalidateQueries({ queryKey })

  const back = (
    <Button variant="ghost" size="sm" className="self-start" onClick={() => leaveThen(onBack)}>
      <ArrowLeft className="h-4 w-4" /> Volver a la agenda
    </Button>
  )
  if (isError) return <>{back}<SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} /></>
  if (!data) return <>{back}<Skeleton className="h-64" /></>

  const delivered = data.students.flatMap((s) => (s.submission ? [{ ...s, submission: s.submission }] : []))
  const missing = data.students.filter((s) => !s.submission)
  return (
    <>
      {back}
      <div>
        <h3 className="break-words text-sm font-black text-uecg-text">{data.title}</h3>
        <p className="text-caption text-uecg-gray">
          Hasta el {formatMoment(data.submitBy)} · {data.acceptsLate ? 'recibe entregas tardías' : 'no recibe entregas tardías'}
        </p>
        {data.notes && <p className="mt-1 whitespace-pre-line break-words text-caption text-uecg-text">{data.notes}</p>}
      </div>

      <section aria-labelledby="homework-delivered">
        <h4 id="homework-delivered" className="label-swiss">Entregaron ({delivered.length})</h4>
        {delivered.length === 0 ? (
          <p className="py-4 text-center text-caption text-uecg-gray">Todavía nadie entregó.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {delivered.map((s) => (
              <SubmissionItem key={s.enrollmentId} name={s.name} submission={s.submission} canReview={data.canReview} onChanged={refresh} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="homework-missing">
        <h4 id="homework-missing" className="label-swiss">Faltan ({missing.length})</h4>
        {missing.length === 0 ? (
          <p className="text-caption text-uecg-success">Entregó todo el curso.</p>
        ) : (
          <ul className="border border-uecg-line p-3 text-caption leading-relaxed text-uecg-text">
            {missing.map((s) => <li key={s.enrollmentId}>{s.name}</li>)}
          </ul>
        )}
      </section>
      <p className="text-caption leading-relaxed text-uecg-gray">
        El estudiante y sus tutores ven tu comentario. Si en un archivo se ve el rostro de alguien, elimínalo.
      </p>
    </>
  )
}

interface ItemProps {
  name: string
  submission: HomeworkSubmission
  canReview: boolean
  onChanged: () => void
}

function SubmissionItem({ name, submission: s, canReview, onChanged }: ItemProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const feedback = useMutation({
    mutationFn: (text: string) => AgendaService.sendFeedback(s.id, text),
    onSuccess: () => {
      toast.success('Comentario enviado')
      setDraft(null)
      onChanged()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo enviar el comentario.')),
  })
  useUnsavedChanges(!!draft?.trim() && draft !== s.feedback && !feedback.isPending, { label: `el comentario a ${name}` })

  return (
    <li className="border border-uecg-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 break-words text-xs font-bold text-uecg-text">{name}</p>
        {s.late && <Badge tone="warning">Con retraso</Badge>}
        {s.reviewed ? <Badge tone="success">Revisada</Badge> : <Badge tone="info">Por revisar</Badge>}
      </div>
      <p className="text-caption text-uecg-gray">{formatMoment(s.submittedAt)}</p>
      {s.text && <p className="mt-2 whitespace-pre-line break-words text-xs leading-relaxed text-uecg-text">{s.text}</p>}
      {s.hasDocument && (
        <DocumentButtons
          noun="archivo"
          student={name}
          load={() => AgendaService.document(s.id)}
          remove={canReview ? () => AgendaService.removeDocument(s.id) : undefined}
          onRemoved={onChanged}
          keeps="La entrega se conserva."
        />
      )}
      {!s.text && !s.hasDocument && <p className="mt-2 text-caption text-uecg-gray">El archivo fue eliminado.</p>}

      {draft === null ? (
        <>
          {s.feedback && (
            <p className="mt-2 whitespace-pre-line break-words border-l-2 border-uecg-blue pl-3 text-caption text-uecg-text">
              {s.feedback}
              {!s.reviewed && <span className="block text-uecg-gray">Cambió su entrega después de este comentario.</span>}
            </p>
          )}
          {canReview && (
            <Button variant="ghost" size="sm" className="mt-2" aria-label={`Comentar a ${name}`} onClick={() => setDraft(s.feedback ?? '')}>
              {s.feedback ? 'Cambiar comentario' : 'Comentar'}
            </Button>
          )}
        </>
      ) : (
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (draft.trim() && !feedback.isPending) feedback.mutate(draft.trim())
          }}
        >
          <SwissTextarea aria-label={`Comentario para ${name}`} rows={3} maxLength={500} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" loading={feedback.isPending} loadingText="Enviando…" disabled={!draft.trim()}>Enviar comentario</Button>
            <Button type="button" variant="ghost" size="sm" disabled={feedback.isPending} onClick={() => setDraft(null)}>Cancelar</Button>
          </div>
        </form>
      )}
    </li>
  )
}
