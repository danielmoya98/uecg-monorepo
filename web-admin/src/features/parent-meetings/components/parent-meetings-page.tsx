import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, ListChecks, Plus, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { apiErrorMessage } from '@/shared/api/api-error'
import { Badge, Button, confirm, PageHeader, SkeletonList, SwissEmptyState } from '@/shared/ui'
import { ParentMeetingsService } from '../api/parent-meetings.service'
import { meetingWhen } from '../lib'
import type { MeetingClassroom, ParentMeetingSummary } from '../types/parent-meetings.types'
import { MeetingDrawer } from './meeting-drawer'
import { NewMeetingDrawer } from './new-meeting-drawer'

const STATUS = {
  UPCOMING: { label: 'Próxima', tone: 'info' },
  PAST: { label: 'Realizada', tone: 'neutral' },
  CANCELLED: { label: 'Cancelada', tone: 'danger' },
} as const

export function ParentMeetingsPage() {
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<ParentMeetingSummary | null>(null)
  const { data, isError, refetch } = useQuery({ queryKey: ['parent-meetings'], queryFn: ParentMeetingsService.list })
  const cancel = useMutation({
    mutationFn: ParentMeetingsService.cancel,
    onSuccess: () => {
      toast.success('Reunión cancelada. Se está avisando a los tutores.')
      void queryClient.invalidateQueries({ queryKey: ['parent-meetings'] })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo cancelar.')),
  })

  const handleCancel = async (m: ParentMeetingSummary) => {
    const ok = await confirm({
      title: `¿Cancelar «${m.title}»?`,
      description: 'Se avisa a todos los tutores convocados que la reunión ya no se realizará. No se puede deshacer.',
      confirmLabel: 'Cancelar reunión',
      tone: 'danger',
    })
    if (ok) cancel.mutate(m.id)
  }

  const canCreate = !!data && (data.canInviteAll || data.classrooms.length > 0)
  // Las próximas, de la más cercana a la más lejana; después, las demás.
  const upcoming = data?.meetings.filter((m) => m.status === 'UPCOMING').reverse() ?? []
  const others = data?.meetings.filter((m) => m.status !== 'UPCOMING') ?? []
  const section = (title: string, items: ParentMeetingSummary[]) =>
    items.length > 0 && (
      <section className="flex flex-col gap-3">
        <h2 className="label-swiss">{title} ({items.length})</h2>
        {items.map((m) => (
          <MeetingRow key={m.id} meeting={m} classrooms={data!.classrooms} isCancelling={cancel.isPending} onOpen={() => setOpen(m)} onCancel={() => void handleCancel(m)} />
        ))}
      </section>
    )

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Reuniones de padres" description="Convoca a los tutores, mira quién confirmó y marca quién asistió.">
        {canCreate && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Nueva reunión</Button>
        )}
      </PageHeader>

      {isError ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
      ) : !data ? (
        <SkeletonList rows={4} label="Cargando reuniones" />
      ) : !canCreate ? (
        <SwissEmptyState icon={UsersRound} title="No asesoras ningún curso" description="Dirección asigna al asesor en «Cursos y Paralelos». Cuando te asigne uno, podrás convocar a sus tutores." />
      ) : data.meetings.length === 0 ? (
        <SwissEmptyState icon={UsersRound} title="Sin reuniones" description="Las reuniones que convoques en esta gestión aparecerán aquí." />
      ) : (
        <>
          {section('Próximas', upcoming)}
          {section('Anteriores y canceladas', others)}
        </>
      )}

      {data && <NewMeetingDrawer isOpen={creating} onClose={() => setCreating(false)} canInviteAll={data.canInviteAll} classrooms={data.classrooms} />}
      <MeetingDrawer meeting={open} canWrite={!!data?.canInviteAll} onClose={() => setOpen(null)} />
    </div>
  )
}

interface RowProps {
  meeting: ParentMeetingSummary
  classrooms: MeetingClassroom[]
  isCancelling: boolean
  onOpen: () => void
  onCancel: () => void
}

function MeetingRow({ meeting: m, classrooms, isCancelling, onOpen, onCancel }: RowProps) {
  const invited = classrooms.filter((c) => m.classroomIds.includes(c.id)).map(classroomLabel)
  const figures = [
    ['Familias', m.totals.families],
    ['Asistirán', m.totals.YES],
    ['No podrán', m.totals.NO],
    ['Sin responder', m.totals.PENDING],
    ...(m.canMarkAttendance ? [['Asistieron', m.totals.attended] as const] : []),
  ] as const
  return (
    <article className="flex flex-col gap-4 border border-uecg-line bg-uecg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge tone={STATUS[m.status].tone}>{STATUS[m.status].label}</Badge>
          <h3 className="mt-1.5 break-words text-sm font-black text-uecg-text">{m.title}</h3>
          <p className="text-xs text-uecg-text first-letter:uppercase">{meetingWhen(m)} · {m.place}</p>
          <p className="text-caption text-uecg-gray">
            {m.wholeSchool ? 'Todo el colegio' : invited.join(', ') || 'Cursos eliminados'} · Convocó {m.createdBy}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" leftIcon={<ListChecks className="h-4 w-4" />} onClick={onOpen} aria-label={`Ver familias de ${m.title}`}>
            {m.canMarkAttendance ? 'Familias y asistencia' : 'Ver familias'}
          </Button>
          {m.canCancel && (
            <Button variant="secondary" leftIcon={<Ban className="h-4 w-4" />} disabled={isCancelling} onClick={onCancel} aria-label={`Cancelar ${m.title}`}>
              Cancelar
            </Button>
          )}
        </div>
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-caption text-uecg-gray">{label}</dt>
            <dd className="text-lg font-black tabular-nums text-uecg-text">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
