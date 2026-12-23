import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircle, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { WhatsappDialog, type WhatsappTarget } from '@/features/whatsapp-messages'
import { apiErrorMessage } from '@/shared/api/api-error'
import { matchesWords } from '@/shared/lib/search'
import { Badge, Button, DrawerBody, DrawerShell, Skeleton, SwissEmptyState, SwissSearchInput, SwissSelect } from '@/shared/ui'
import { ParentMeetingsService } from '../api/parent-meetings.service'
import { ANSWERS, meetingWhen } from '../lib'
import type { MeetingFamily, ParentMeeting, ParentMeetingDetail } from '../types/parent-meetings.types'

const FILTERS: { id: string; label: string; test: (f: MeetingFamily) => boolean }[] = [
  { id: 'YES', label: 'Asistirán', test: (f) => f.answer === 'YES' },
  { id: 'NO', label: 'No podrán', test: (f) => f.answer === 'NO' },
  { id: 'PENDING', label: 'Sin responder', test: (f) => f.answer === 'PENDING' },
  { id: 'NO_APP', label: 'Sin cuenta en la app', test: (f) => !f.guardians.some((g) => g.hasApp) },
  { id: 'ATTENDED', label: 'Asistieron', test: (f) => f.guardians.some((g) => g.attended) },
  { id: 'ABSENT', label: 'No asistieron', test: (f) => !f.guardians.some((g) => g.attended) },
]

interface Props {
  meeting: ParentMeeting | null
  /** Dirección y Regencia: el asesor no ve el celular de los tutores. */
  canWrite: boolean
  onClose: () => void
}

/** Respuesta de cada familia y, desde el día de la reunión, quién asistió. */
export function MeetingDrawer({ meeting, canWrite, onClose }: Props) {
  return (
    <DrawerShell isOpen={!!meeting} onClose={onClose} title={meeting?.title} kicker="Reunión de padres" icon={<UsersRound className="w-5 h-5" />} maxWidth="max-w-[600px]">
      <DrawerBody className="flex flex-col gap-4">{meeting && <Families key={meeting.id} id={meeting.id} canWrite={canWrite} />}</DrawerBody>
    </DrawerShell>
  )
}

function Families({ id, canWrite }: { id: string; canWrite: boolean }) {
  const queryClient = useQueryClient()
  const queryKey = ['parent-meetings', id]
  const [text, setText] = useState('')
  const [filter, setFilter] = useState('')
  const [whatsapp, setWhatsapp] = useState<WhatsappTarget | null>(null)
  const { data, isError, refetch } = useQuery({ queryKey, queryFn: () => ParentMeetingsService.detail(id) })

  const mark = useMutation({
    mutationFn: ({ guardianId, attended }: { guardianId: string; attended: boolean }) =>
      ParentMeetingsService.setAttendance(id, guardianId, attended),
    onMutate: async ({ guardianId, attended }) => {
      await queryClient.cancelQueries({ queryKey })
      setAttended(guardianId, attended)
    },
    onError: (e, { guardianId, attended }) => {
      setAttended(guardianId, !attended)
      toast.error(apiErrorMessage(e, 'No se guardó la asistencia.'))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['parent-meetings'], exact: true }),
  })
  /** El mismo tutor puede estar en varias filas: una por hijo. */
  const setAttended = (guardianId: string, attended: boolean) =>
    queryClient.setQueryData<ParentMeetingDetail>(queryKey, (old) =>
      old && {
        ...old,
        rows: old.rows.map((r) => ({ ...r, guardians: r.guardians.map((g) => (g.id === guardianId ? { ...g, attended } : g)) })),
      },
    )

  if (isError) return <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
  if (!data) return <Skeleton className="h-64" />

  const options = FILTERS.filter((f) => data.canMarkAttendance || (f.id !== 'ATTENDED' && f.id !== 'ABSENT'))
  const test = options.find((f) => f.id === filter)?.test
  const rows = data.rows.filter(
    (r) => (!test || test(r)) && (!text.trim() || matchesWords([r.student, ...r.guardians.map((g) => g.fullName)].join(' '), text)),
  )

  return (
    <>
      <div className="border border-uecg-line p-3 text-xs text-uecg-text">
        <p className="font-bold first-letter:uppercase">{meetingWhen(data)} · {data.place}</p>
        {data.topics && <p className="mt-1 whitespace-pre-line break-words">{data.topics}</p>}
      </div>
      {/* En su caja: el buscador crece y, en una columna, se estiraría a lo alto. */}
      <div className="flex shrink-0">
        <SwissSearchInput value={text} onChange={setText} placeholder="Buscar por estudiante o tutor..." />
      </div>
      <SwissSelect
        value={filter}
        onChange={setFilter}
        options={[{ id: '', label: `Todas las familias (${data.rows.length})` }, ...options.map((f) => ({ id: f.id, label: `${f.label} (${data.rows.filter(f.test).length})` }))]}
        placeholder="Todas las familias"
      />
      <p className="text-caption text-uecg-gray">
        {data.canMarkAttendance
          ? 'Marca a los tutores que asistieron. Se guarda al instante.'
          : data.status === 'CANCELLED'
            ? 'La reunión se canceló.'
            : 'El día de la reunión podrás marcar aquí quién asistió.'}
      </p>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-caption text-uecg-gray">Ninguna familia con esos datos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.enrollmentId} className="border border-uecg-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-xs font-black text-uecg-text">{r.student}</p>
                  <p className="text-caption text-uecg-gray">{classroomLabel(r.classroom)}</p>
                </div>
                <Badge tone={ANSWERS[r.answer].tone}>{ANSWERS[r.answer].label}</Badge>
              </div>
              {r.guardians.length === 0 && <p className="mt-2 text-caption text-uecg-warning">No tiene tutores registrados.</p>}
              {r.guardians.map((g) => {
                const about = [
                  g.relationship.charAt(0) + g.relationship.slice(1).toLowerCase(),
                  g.attending === null ? (g.hasApp ? 'sin responder' : 'sin cuenta en la app') : g.attending ? 'asistirá' : 'no podrá',
                ].join(' · ')
                const label = (
                  <span className="min-w-0">
                    <span className="block break-words text-xs font-bold text-uecg-text">{g.fullName}</span>
                    <span className="block text-caption text-uecg-gray">{about}</span>
                    {g.comment && <span className="block break-words text-caption text-uecg-text">«{g.comment}»</span>}
                  </span>
                )
                return data.canMarkAttendance ? (
                  <label key={g.id} className="mt-2 flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Asistió ${g.fullName}`}
                      checked={g.attended}
                      onChange={(e) => mark.mutate({ guardianId: g.id, attended: e.target.checked })}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-uecg-blue"
                    />
                    {label}
                  </label>
                ) : (
                  <div key={g.id} className="mt-2">{label}</div>
                )
              })}
              {canWrite && data.status === 'UPCOMING' && r.guardians.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  aria-label={`Escribir por WhatsApp a los tutores de ${r.student}`}
                  onClick={() => setWhatsapp({ studentId: r.studentId, studentName: r.student, kind: 'MEETING', meetingId: id })}
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <WhatsappDialog target={whatsapp} onClose={() => setWhatsapp(null)} />
    </>
  )
}
