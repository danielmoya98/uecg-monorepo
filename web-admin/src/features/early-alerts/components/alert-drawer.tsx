import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { StudentObservationsPanel } from '@/features/student-observations'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { Badge, Button, DrawerActions, DrawerBody, DrawerShell, LevelBadge, SwissTextarea } from '@/shared/ui'
import { EarlyAlertsService } from '../api/early-alerts.service'
import { REASON_LABELS } from '../lib/reasons'
import type { StudentAlert } from '../types/early-alerts.types'

const MIN_NOTE = 5
const when = (iso: string) => new Date(iso).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

/** Por qué aparece el estudiante, qué se hizo antes y qué se hizo ahora. */
interface Props {
  alert: StudentAlert | null
  seesObservations?: boolean
  onClose: () => void
}

export function AlertDrawer({ alert, seesObservations = false, onClose }: Props) {
  return (
    <DrawerShell
      isOpen={!!alert}
      onClose={onClose}
      title={alert?.fullName}
      kicker="Alerta temprana"
      icon={<BellRing className="w-5 h-5" />}
      maxWidth="max-w-[480px]"
    >
      {alert && <AlertDetail key={alert.enrollmentId} alert={alert} seesObservations={seesObservations} onClose={onClose} />}
    </DrawerShell>
  )
}

function AlertDetail({ alert, seesObservations, onClose }: Props & { alert: StudentAlert }) {
  const [note, setNote] = useState('')
  const queryClient = useQueryClient()
  const typed = note.trim()
  const save = useMutation({
    mutationFn: () => EarlyAlertsService.addFollowUp(alert.enrollmentId, typed),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['early-alerts'] })
      toast.success('Seguimiento guardado', { description: 'La alerta pasó a «Atendidas».' })
      onClose()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo guardar el seguimiento.')),
  })
  useUnsavedChanges(typed !== '' && !save.isPending && !save.isSuccess, { label: 'el seguimiento' })

  return (
    <DrawerBody className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <LevelBadge level={alert.classroom.level}>{classroomLabel(alert.classroom)}</LevelBadge>
        <Badge tone={alert.level === 'URGENT' ? 'danger' : 'warning'}>{alert.level === 'URGENT' ? 'Urgente' : 'En observación'}</Badge>
        <Link
          to="/students"
          search={{ q: alert.fullName, enrollment: alert.enrollmentId, open: 'kardex' }}
          className="ml-auto inline-flex items-center gap-1 text-caption font-bold text-uecg-blue underline-offset-4 hover:underline"
        >
          Ver kárdex <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <section aria-labelledby="alert-reasons">
        <h3 id="alert-reasons" className="label-swiss">Por qué aparece</h3>
        <ul className="flex flex-col gap-2">
          {alert.reasons.map((r) => (
            <li key={r.type} className="border border-uecg-line bg-uecg-surface p-3">
              <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">{REASON_LABELS[r.type]}</p>
              <p className="mt-0.5 text-xs font-bold text-uecg-text">{r.text}</p>
              <p className="mt-1 text-caption leading-relaxed text-uecg-gray tabular-nums">{r.details.join(' · ')}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="alert-history">
        <h3 id="alert-history" className="label-swiss">Seguimiento anterior</h3>
        {alert.followUps.length === 0 ? (
          <p className="text-caption text-uecg-gray">Todavía no hay ninguno.</p>
        ) : (
          <ol className="flex flex-col gap-3 border-l-2 border-uecg-line pl-4">
            {alert.followUps.map((f) => (
              <li key={f.id}>
                <p className="whitespace-pre-line break-words text-xs text-uecg-text">{f.note}</p>
                <p className="mt-0.5 text-caption text-uecg-gray">{f.author} · {when(f.createdAt)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      {seesObservations && (
        <section aria-labelledby="alert-observations">
          <h3 id="alert-observations" className="label-swiss">Observaciones de docentes</h3>
          <StudentObservationsPanel enrollmentId={alert.enrollmentId} />
        </section>
      )}

      <div className="mt-auto">
        <label htmlFor="follow-up-note" className="label-swiss">Qué se hizo</label>
        <SwissTextarea
          id="follow-up-note"
          rows={4}
          maxLength={500}
          showCount
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ej.: Se conversó con la madre; traerá el certificado el lunes."
        />
        <p className="mt-1 text-caption leading-relaxed text-uecg-gray">
          No se envía nada a la familia; el asesor del curso también puede leerlo. La alerta vuelve si algo empeora, aparece otro motivo o sigue igual después de 60 días.
        </p>
      </div>
      <DrawerActions className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cerrar</Button>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={typed.length < MIN_NOTE}>Guardar seguimiento</Button>
      </DrawerActions>
    </DrawerBody>
  )
}
