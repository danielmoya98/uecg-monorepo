import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock, Plus, Vote } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { Badge, Button, confirm, PageHeader, SkeletonList, SwissEmptyState } from '@/shared/ui'
import { SurveysService } from '../api/surveys.service'
import { audienceLabel } from '../lib'
import type { Survey, SurveyList } from '../types/surveys.types'
import { NewSurveyDrawer } from './new-survey-drawer'

const dayText = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })

export function SurveysPage() {
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const { data, isError, refetch } = useQuery({ queryKey: ['surveys'], queryFn: SurveysService.list })
  const close = useMutation({
    mutationFn: SurveysService.close,
    onSuccess: () => toast.success('Encuesta cerrada.'),
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo cerrar.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['surveys'] }),
  })

  const handleClose = async (s: Survey) => {
    const ok = await confirm({
      title: '¿Cerrar la encuesta ahora?',
      description: `«${s.question}» dejará de recibir respuestas. No se puede volver a abrir.`,
      confirmLabel: 'Cerrar encuesta',
      tone: 'danger',
    })
    if (ok) close.mutate(s.id)
  }

  const section = (title: string, items: Survey[]) =>
    items.length > 0 && (
      <section className="flex flex-col gap-3">
        <h2 className="label-swiss">{title} ({items.length})</h2>
        {items.map((s) => (
          <SurveyCard key={s.id} survey={s} list={data!} isClosing={close.isPending} onClose={() => void handleClose(s)} />
        ))}
      </section>
    )

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Encuestas" description="Pregunta algo corto a las familias y mira el resultado al momento.">
        {data && data.classrooms.length > 0 && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Nueva encuesta</Button>
        )}
      </PageHeader>

      {isError ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
      ) : !data ? (
        <SkeletonList rows={4} label="Cargando encuestas" />
      ) : data.classrooms.length === 0 ? (
        <SwissEmptyState icon={Vote} title="Todavía no hay cursos" description="Para preguntar a las familias hace falta una gestión activa con sus cursos." />
      ) : data.surveys.length === 0 ? (
        <SwissEmptyState icon={Vote} title="Sin encuestas" description="Las encuestas que publiques en esta gestión aparecerán aquí." />
      ) : (
        <>
          {section('Abiertas', data.surveys.filter((s) => s.open))}
          {section('Cerradas', data.surveys.filter((s) => !s.open))}
        </>
      )}

      {data && <NewSurveyDrawer isOpen={creating} onClose={() => setCreating(false)} classrooms={data.classrooms} minAnswers={data.minAnswers} />}
    </div>
  )
}

interface CardProps {
  survey: Survey
  list: SurveyList
  isClosing: boolean
  onClose: () => void
}

function SurveyCard({ survey: s, list, isClosing, onClose }: CardProps) {
  const top = Math.max(...s.options.map((o) => o.votes ?? 0))
  const figures = [
    ['Familias', s.families],
    ['Respondieron', s.familiesReplied],
    ['Faltan', s.families - s.familiesReplied],
  ] as const
  return (
    <article className="flex flex-col gap-4 border border-uecg-line bg-uecg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge tone={s.open ? 'success' : 'neutral'}>{s.open ? 'Abierta' : 'Cerrada'}</Badge>
          <h3 className="mt-1.5 break-words text-sm font-black text-uecg-text">{s.question}</h3>
          <p className="text-caption text-uecg-gray">
            {audienceLabel(s, list.classrooms)} · {s.open ? `Hasta el ${dayText(s.closesOn)}` : `Era hasta el ${dayText(s.closesOn)}`} · Publicó {s.createdBy}
          </p>
        </div>
        {s.open && (
          <Button variant="secondary" leftIcon={<Lock className="h-4 w-4" />} disabled={isClosing} onClick={onClose} aria-label={`Cerrar ahora: ${s.question}`}>
            Cerrar ahora
          </Button>
        )}
      </div>

      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-caption text-uecg-gray">{label}</dt>
            <dd className="text-lg font-black tabular-nums text-uecg-text">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="flex max-w-2xl flex-col gap-3">
        {s.options.map((o) => {
          const percent = s.answers && o.votes !== null ? Math.round((o.votes / s.answers) * 100) : 0
          return (
            <li key={o.id}>
              <div className="flex items-baseline justify-between gap-3 text-xs text-uecg-text">
                <span className={`min-w-0 break-words ${o.votes && o.votes === top ? 'font-black' : ''}`}>{o.text}</span>
                {o.votes !== null && <span className="shrink-0 tabular-nums">{percent} % ({o.votes})</span>}
              </div>
              {o.votes !== null && (
                <div className="mt-1 h-2 bg-uecg-surface" aria-hidden>
                  <div className="h-full rounded-r bg-uecg-blue" style={{ width: `${percent}%` }} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-caption text-uecg-gray">
        {s.answers < list.minAnswers
          ? `Los resultados se muestran desde ${list.minAnswers} respuestas, para que nadie quede en evidencia. Hay ${s.answers}.`
          : `${s.answers} tutores respondieron. De una familia pueden responder varios.`}
      </p>
    </article>
  )
}
