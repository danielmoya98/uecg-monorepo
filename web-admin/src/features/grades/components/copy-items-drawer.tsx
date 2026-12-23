import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import {
  Badge, Button, DateField, DrawerActions, DrawerBody, DrawerShell, Skeleton, SwissEmptyState,
} from '@/shared/ui'
import { GradesService } from '../api/grades.service'
import type { ContinuousAssessmentItem, CopyTarget } from '../types/grades.types'

interface Props {
  isOpen: boolean
  onClose: () => void
  teacherAssignmentId: string
  trimesterId: string
}

interface Dates {
  activityDate: string
  dueDate: string
}

const day = (iso?: string | null) => iso?.slice(0, 10) ?? ''
const dateKey = (targetId: string, itemId: string) => `${targetId}|${itemId}`
const toggled = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])

/** La misma regla que la API: igual título, dimensión y fecha. */
const exists = (target: CopyTarget, item: ContinuousAssessmentItem, activityDate: string) =>
  target.items.some(
    (i) =>
      i.title.trim().toLowerCase() === item.title.trim().toLowerCase() &&
      i.dimension === item.dimension &&
      day(i.activityDate) === activityDate,
  )

/** Copia actividades, sin notas, a otros cursos donde el docente da la misma materia. */
export function CopyItemsDrawer({ isOpen, onClose, ...source }: Props) {
  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Copiar a otro curso"
      kicker="Cuaderno pedagógico"
      icon={<Copy className="w-5 h-5" />}
      maxWidth="max-w-[560px]"
    >
      {isOpen && <CopyForm {...source} onClose={onClose} />}
    </DrawerShell>
  )
}

function CopyForm({ teacherAssignmentId, trimesterId, onClose }: Omit<Props, 'isOpen'>) {
  const queryClient = useQueryClient()
  const [itemIds, setItemIds] = useState<string[]>([])
  const [targetIds, setTargetIds] = useState<string[]>([])
  /** Solo las fechas cambiadas; las demás son las de la actividad original. */
  const [changed, setChanged] = useState<Record<string, Partial<Dates>>>({})

  const items = useQuery({
    queryKey: ['continuous-items', teacherAssignmentId, trimesterId, 'TODAS'],
    queryFn: () => GradesService.getContinuousItems(teacherAssignmentId, trimesterId),
  })
  const targets = useQuery({
    queryKey: ['copy-targets', teacherAssignmentId, trimesterId],
    queryFn: () => GradesService.getCopyTargets(teacherAssignmentId, trimesterId),
    staleTime: 0,
  })

  const chosenItems = (items.data ?? []).filter((i) => itemIds.includes(i.id))
  const datesOf = (targetId: string, item: ContinuousAssessmentItem): Dates => ({
    activityDate: day(item.activityDate),
    dueDate: day(item.dueDate),
    ...changed[dateKey(targetId, item.id)],
  })
  const setDates = (targetId: string, itemId: string, dates: Partial<Dates>) => {
    const key = dateKey(targetId, itemId)
    setChanged((all) => ({ ...all, [key]: { ...all[key], ...dates } }))
  }

  const plan = (targets.data ?? [])
    .filter((t) => targetIds.includes(t.id))
    .map((target) => ({
      target,
      rows: chosenItems.map((item) => {
        const dates = datesOf(target.id, item)
        return {
          item,
          dates,
          repeated: exists(target, item, dates.activityDate),
          invalid: !dates.activityDate || (!!dates.dueDate && dates.dueDate < dates.activityDate),
        }
      }),
    }))
  const toCopy = plan.flatMap((p) => p.rows).filter((r) => !r.repeated)
  const invalid = toCopy.some((r) => r.invalid)

  const copy = useMutation({
    mutationFn: () =>
      GradesService.copyContinuousItems({
        teacherAssignmentId,
        trimesterId,
        targets: plan
          .map(({ target, rows }) => ({
            teacherAssignmentId: target.id,
            items: rows
              .filter((r) => !r.repeated)
              .map(({ item, dates }) => ({
                itemId: item.id,
                activityDate: dates.activityDate,
                ...(item.kind === 'ACTIVITY' && dates.dueDate && { dueDate: dates.dueDate }),
              })),
          }))
          .filter((t) => t.items.length > 0),
      }),
    onSuccess: ({ copied }) => {
      for (const key of ['continuous-items', 'continuous-summary', 'copy-targets'])
        void queryClient.invalidateQueries({ queryKey: [key] })
      toast.success(copied === 1 ? 'Actividad copiada' : `${copied} actividades copiadas`)
      onClose()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudieron copiar las actividades.')),
  })
  useUnsavedChanges(itemIds.length > 0 && !copy.isPending && !copy.isSuccess, { label: 'la copia de actividades' })

  if (items.isError || targets.isError)
    return (
      <DrawerBody>
        <SwissEmptyState
          variant="error"
          action={{ label: 'Reintentar', onClick: () => void Promise.all([items.refetch(), targets.refetch()]) }}
        />
      </DrawerBody>
    )
  if (!items.data || !targets.data)
    return <DrawerBody className="flex flex-col gap-4">{[1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</DrawerBody>
  if (targets.data.length === 0)
    return (
      <DrawerBody>
        <SwissEmptyState
          icon={Copy}
          title="No hay otro curso"
          description="Solo se copia a cursos donde el mismo docente da esta materia en la gestión."
        />
      </DrawerBody>
    )

  const allChosen = itemIds.length === items.data.length
  return (
    <DrawerBody className="flex flex-col gap-6">
      <fieldset>
        <div className="flex items-center justify-between gap-3">
          <legend className="label-swiss float-left">1. Qué actividades</legend>
          <Button variant="ghost" size="sm" onClick={() => setItemIds(allChosen ? [] : items.data.map((i) => i.id))}>
            {allChosen ? 'Quitar todas' : 'Elegir todas'}
          </Button>
        </div>
        <div className="divide-y divide-uecg-line border border-uecg-line">
          {items.data.map((item) => (
            <Choice key={item.id} checked={itemIds.includes(item.id)} onToggle={() => setItemIds(toggled(itemIds, item.id))}>
              <span className="block break-words font-bold">{item.title}</span>
              <span className="text-caption text-uecg-gray">
                {item.dimension === 'AUTOEVALUACION' ? 'AUTOEVALUACIÓN' : item.dimension} · {item.maxScore} pts ·{' '}
                {item.kind === 'ACTIVITY' ? 'Con entrega' : 'Valoración'}
              </span>
            </Choice>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-swiss">2. A qué cursos</legend>
        <div className="divide-y divide-uecg-line border border-uecg-line">
          {targets.data.map((t) => (
            <Choice key={t.id} checked={targetIds.includes(t.id)} disabled={!!t.blocked} onToggle={() => setTargetIds(toggled(targetIds, t.id))}>
              <span className="block font-bold">{classroomLabel(t.classroom)}</span>
              {t.blocked && <span className="text-caption text-uecg-gray">{t.blocked}</span>}
            </Choice>
          ))}
        </div>
      </fieldset>

      {chosenItems.length > 0 && plan.length > 0 && (
        <section aria-labelledby="copy-dates">
          <h3 id="copy-dates" className="label-swiss">3. Revisa las fechas</h3>
          <div className="flex flex-col gap-5">
            {plan.map(({ target, rows }) => (
              <div key={target.id} className="flex flex-col gap-2">
                <h4 className="text-xs font-black text-uecg-text">{classroomLabel(target.classroom)}</h4>
                {rows.map(({ item, dates, repeated, invalid: wrong }) => {
                  const name = `${item.title}, ${classroomLabel(target.classroom)}`
                  return (
                    <div key={item.id} className="border border-uecg-line p-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="min-w-0 break-words text-xs font-bold text-uecg-text">{item.title}</span>
                        {repeated && <Badge tone="warning">Ya existe</Badge>}
                      </div>
                      <div className="mt-2 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                        <label className="text-caption text-uecg-gray">
                          Fecha
                          <DateField
                            aria-label={`Fecha de ${name}`}
                            value={dates.activityDate}
                            onChange={(e) => setDates(target.id, item.id, { activityDate: e.target.value })}
                          />
                        </label>
                        {item.kind === 'ACTIVITY' && (
                          <label className="text-caption text-uecg-gray">
                            Entrega (opcional)
                            <DateField
                              aria-label={`Entrega de ${name}`}
                              min={dates.activityDate}
                              value={dates.dueDate}
                              onChange={(e) => setDates(target.id, item.id, { dueDate: e.target.value })}
                            />
                          </label>
                        )}
                      </div>
                      {wrong && !repeated && (
                        <p className="mt-2 text-caption font-bold text-uecg-danger">
                          {dates.activityDate ? 'La entrega no puede ser anterior a la fecha.' : 'Falta la fecha.'}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-caption leading-relaxed text-uecg-gray">
        No se copian notas ni entregas. Las que ya existen con el mismo título, dimensión y fecha se omiten. Los estudiantes de cada
        curso reciben un solo aviso por las actividades con entrega.
      </p>

      <DrawerActions className="mt-auto flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={copy.isPending}>Cancelar</Button>
        <Button onClick={() => copy.mutate()} loading={copy.isPending} disabled={toCopy.length === 0 || invalid}>
          {toCopy.length === 0 ? 'Copiar' : `Crear ${toCopy.length} ${toCopy.length === 1 ? 'copia' : 'copias'}`}
        </Button>
      </DrawerActions>
    </DrawerBody>
  )
}

interface ChoiceProps {
  checked: boolean
  disabled?: boolean
  onToggle: () => void
  children: React.ReactNode
}

function Choice({ checked, disabled, onToggle, children }: ChoiceProps) {
  return (
    <label className={`flex items-start gap-3 p-3 text-xs text-uecg-text ${disabled ? 'opacity-60' : 'cursor-pointer hover:bg-uecg-surface'}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={onToggle} className="mt-0.5 h-4 w-4 shrink-0 accent-uecg-blue" />
      <span className="min-w-0">{children}</span>
    </label>
  )
}
