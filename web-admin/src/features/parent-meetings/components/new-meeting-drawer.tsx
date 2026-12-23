import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { Button, DateField, DrawerBody, DrawerShell, SwissTextarea } from '@/shared/ui'
import { ParentMeetingsService } from '../api/parent-meetings.service'
import type { MeetingClassroom } from '../types/parent-meetings.types'

const EMPTY = { title: '', topics: '', date: '', time: '', place: '' }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })

interface Props {
  isOpen: boolean
  onClose: () => void
  canInviteAll: boolean
  classrooms: MeetingClassroom[]
}

export function NewMeetingDrawer({ isOpen, onClose, ...rest }: Props) {
  return (
    <DrawerShell isOpen={isOpen} onClose={onClose} title="Nueva reunión" kicker="Reuniones de padres" icon={<UsersRound className="w-5 h-5" />} maxWidth="max-w-[480px]">
      <DrawerBody>{isOpen && <MeetingForm onClose={onClose} {...rest} />}</DrawerBody>
    </DrawerShell>
  )
}

function MeetingForm({ onClose, canInviteAll, classrooms }: Omit<Props, 'isOpen'>) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(EMPTY)
  const [wholeSchool, setWholeSchool] = useState(canInviteAll)
  // El asesor de un solo curso no tiene nada que elegir.
  const [chosen, setChosen] = useState<string[]>(!canInviteAll && classrooms.length === 1 ? [classrooms[0].id] : [])
  const field = (key: keyof typeof EMPTY) => ({
    id: `meeting-${key}`,
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  })

  const create = useMutation({
    mutationFn: () =>
      ParentMeetingsService.create({
        title: form.title.trim(),
        date: form.date,
        time: form.time,
        place: form.place.trim(),
        classroomIds: wholeSchool ? [] : chosen,
        ...(form.topics.trim() && { topics: form.topics.trim() }),
      }),
    onSuccess: () => {
      toast.success('Reunión convocada. Se está avisando a los tutores.')
      void queryClient.invalidateQueries({ queryKey: ['parent-meetings'] })
      onClose()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo convocar la reunión.')),
  })
  useUnsavedChanges(Object.values(form).some(Boolean) && !create.isPending && !create.isSuccess, { label: 'la reunión' })

  const canSubmit =
    form.title.trim().length >= 3 && !!form.date && !!form.time && form.place.trim().length >= 2 && (wholeSchool || chosen.length > 0)

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit && !create.isPending) create.mutate()
      }}
    >
      <div>
        <label htmlFor="meeting-title" className="label-swiss block">Motivo</label>
        <input {...field('title')} className="uecg-field w-full" maxLength={100} placeholder="Ej. Entrega de notas del segundo trimestre" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="meeting-date" className="label-swiss block">Fecha</label>
          <DateField {...field('date')} min={today()} wrapperClassName="w-full" />
        </div>
        <div>
          <label htmlFor="meeting-time" className="label-swiss block">Hora</label>
          <input {...field('time')} type="time" className="uecg-field w-full" />
        </div>
      </div>
      <div>
        <label htmlFor="meeting-place" className="label-swiss block">Lugar</label>
        <input {...field('place')} className="uecg-field w-full" maxLength={100} placeholder="Ej. Salón de actos" />
      </div>
      <div>
        <label htmlFor="meeting-topics" className="label-swiss block">Temas a tratar (opcional)</label>
        <SwissTextarea {...field('topics')} rows={3} maxLength={500} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label-swiss">A quién se convoca</legend>
        {canInviteAll && (
          <label className="flex cursor-pointer items-center gap-2 border border-uecg-line px-3 py-2.5 text-xs font-bold text-uecg-text">
            <input type="checkbox" checked={wholeSchool} onChange={(e) => setWholeSchool(e.target.checked)} className="h-4 w-4 accent-uecg-blue" />
            Tutores de todo el colegio
          </label>
        )}
        {!wholeSchool && (
          <div className="custom-scrollbar grid max-h-56 grid-cols-1 gap-1 overflow-y-auto border border-uecg-line p-2 sm:grid-cols-2">
            {classrooms.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2 px-2 py-2 text-xs font-bold text-uecg-text">
                <input
                  type="checkbox"
                  checked={chosen.includes(c.id)}
                  onChange={() => setChosen((x) => (x.includes(c.id) ? x.filter((id) => id !== c.id) : [...x, c.id]))}
                  className="h-4 w-4 accent-uecg-blue"
                />
                {classroomLabel(c)}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <Button type="submit" loading={create.isPending} loadingText="Convocando…" disabled={!canSubmit}>
        Convocar y avisar a los tutores
      </Button>
      <p className="text-caption leading-relaxed text-uecg-gray">
        Cada tutor recibe el aviso en la app y confirma si asistirá. El día anterior se le recuerda. Una reunión convocada no se edita: si
        cambia la fecha, cancélala y convoca otra.
      </p>
    </form>
  )
}
