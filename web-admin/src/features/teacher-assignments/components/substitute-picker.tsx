import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Badge, Button, Skeleton, SwissEmptyState } from '@/shared/ui'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { TeacherSubstitutionsService } from '../api/substitutions.service'
import type { SubstituteCandidate, SubstituteConflict } from '../types/substitutions.types'

/** Cuántos libres se muestran antes de pedir ver más. */
const FIRST = 5
const DAYS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function conflictText({ dayOfWeek, periodName, reason, subject, classroom }: SubstituteConflict) {
  const when = `${DAYS[dayOfWeek]} ${periodName}`
  if (reason === 'ABSENT') return `${when}: ese día lo suplen`
  return `${when}: ${reason === 'COVERING' ? 'ya suple ' : ''}${subject}, ${classroomLabel(classroom)}`
}

function loadText(c: SubstituteCandidate, lessonDays: number) {
  if (c.maxLoad === 0) return lessonDays === 1 ? 'No tiene clases ese día' : 'No tiene clases esos días'
  const periods = `${c.maxLoad} ${c.maxLoad === 1 ? 'periodo' : 'periodos'}`
  return lessonDays === 1 ? `${periods} ese día` : `Hasta ${periods} por día`
}

interface Props {
  teacherAssignmentId: string
  startDate: string
  endDate: string
  value: string
  onChange: (teacherId: string) => void
  disabled?: boolean
}

/** Docentes para suplir, primero los que tienen esas horas libres. Dirección elige. */
export function SubstitutePicker({ teacherAssignmentId, startDate, endDate, value, onChange, disabled }: Props) {
  const [showAll, setShowAll] = useState(false)
  const ready = !!startDate && !!endDate && startDate <= endDate
  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ['teacherSubstitutions', 'suggestions', teacherAssignmentId, startDate, endDate],
    queryFn: () => TeacherSubstitutionsService.getSuggestions({ teacherAssignmentId, startDate, endDate }),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 0,
  })

  if (!ready)
    return (
      <p className="border border-dashed border-uecg-line p-4 text-xs text-uecg-gray">
        {startDate && endDate ? 'La fecha de fin no puede ser anterior a la de inicio.' : 'Elige las fechas para ver quién está libre.'}
      </p>
    )
  if (isError) return <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
  if (!data) return <Skeleton className="h-40" />

  const { candidates, lessonDays, lessonCount } = data
  const free = candidates.filter((c) => c.busyLessons === 0)
  const shown = candidates.filter((c, i) => showAll || c.id === value || (c.busyLessons === 0 && i < FIRST))

  return (
    <fieldset disabled={disabled} aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
      <legend className="text-micro font-black uppercase tracking-widest text-uecg-gray">Docente suplente</legend>
      <p className="my-2 text-xs text-uecg-text">
        {lessonCount === 0
          ? 'Según el horario, esta materia no tiene clases en esas fechas.'
          : `${lessonCount} ${lessonCount === 1 ? 'periodo' : 'periodos'} por cubrir en ${lessonDays} ${lessonDays === 1 ? 'día' : 'días'}. ` +
            (free.length === 0
              ? 'Nadie está libre en todos: revisa quién choca menos.'
              : `${free.length} ${free.length === 1 ? 'docente está libre' : 'docentes están libres'} en todos.`)}
      </p>

      {shown.length > 0 && (
        <div className="divide-y divide-uecg-line border border-uecg-line bg-uecg-card">
          {shown.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-start gap-3 p-3 text-xs text-uecg-text hover:bg-uecg-surface">
              <input
                type="radio"
                name="substitute"
                checked={value === c.id}
                onChange={() => onChange(c.id)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-uecg-blue"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="break-words font-bold">{c.fullName}</span>
                <span className="flex flex-wrap gap-1">
                  {lessonCount > 0 && (
                    <Badge tone={c.busyLessons ? 'warning' : 'success'}>
                      {c.busyLessons ? `Ocupado en ${c.busyLessons} de ${lessonCount}` : 'Libre'}
                    </Badge>
                  )}
                  {c.sameSubject && <Badge tone="info">Da esta materia</Badge>}
                  {c.sameClassroom && <Badge>Enseña a este curso</Badge>}
                </span>
                {lessonCount > 0 && <span className="text-caption text-uecg-gray">{loadText(c, lessonDays)}</span>}
                {c.conflicts.length > 0 && (
                  <span className="text-caption text-uecg-gray">
                    {c.conflicts.slice(0, 3).map(conflictText).join(' · ')}
                    {c.conflicts.length > 3 && ` · y ${c.conflicts.length - 3} más`}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      )}

      {(showAll || shown.length < candidates.length) && (
        <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Ver menos' : `Ver todos los docentes (${candidates.length})`}
        </Button>
      )}
      <p className="mt-2 text-caption text-uecg-gray">
        Se basa en el horario de clases. No sabe si el docente está en el colegio en su hora libre: confírmalo con él.
      </p>
    </fieldset>
  )
}
