import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Vote, X } from 'lucide-react'
import { toast } from 'sonner'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { Button, DateField, DrawerBody, DrawerShell, IconButton } from '@/shared/ui'
import { SurveysService } from '../api/surveys.service'
import { levelLabel, levelsOf } from '../lib'
import type { SurveyClassroom } from '../types/surveys.types'

const MAX_OPTIONS = 6
const MAX_DAYS = 90
const inBolivia = (daysAhead = 0) =>
  new Date(Date.now() + daysAhead * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })

interface Props {
  isOpen: boolean
  onClose: () => void
  classrooms: SurveyClassroom[]
  minAnswers: number
}

export function NewSurveyDrawer({ isOpen, onClose, ...rest }: Props) {
  return (
    <DrawerShell isOpen={isOpen} onClose={onClose} title="Nueva encuesta" kicker="Encuestas" icon={<Vote className="w-5 h-5" />} maxWidth="max-w-[480px]">
      <DrawerBody>{isOpen && <SurveyForm onClose={onClose} {...rest} />}</DrawerBody>
    </DrawerShell>
  )
}

function SurveyForm({ onClose, classrooms, minAnswers }: Omit<Props, 'isOpen'>) {
  const queryClient = useQueryClient()
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['Sí', 'No'])
  const [closesOn, setClosesOn] = useState('')
  /** «ALL», «PICK» o un nivel. */
  const [audience, setAudience] = useState('ALL')
  const [chosen, setChosen] = useState<string[]>([])
  const levels = levelsOf(classrooms)

  const clean = options.map((o) => o.trim()).filter(Boolean)
  const repeated = new Set(clean.map((o) => o.toLowerCase())).size < clean.length
  const classroomIds = audience === 'ALL' ? [] : audience === 'PICK' ? chosen : classrooms.filter((c) => c.level === audience).map((c) => c.id)

  const create = useMutation({
    mutationFn: () => SurveysService.create({ question: question.trim(), options: clean, closesOn, classroomIds }),
    onSuccess: () => {
      toast.success('Encuesta publicada. Se está avisando a los tutores.')
      void queryClient.invalidateQueries({ queryKey: ['surveys'] })
      onClose()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo publicar la encuesta.')),
  })
  useUnsavedChanges(!!(question || closesOn) && !create.isPending && !create.isSuccess, { label: 'la encuesta' })

  const canSubmit = question.trim().length >= 5 && clean.length >= 2 && !repeated && !!closesOn && (audience === 'ALL' || classroomIds.length > 0)

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit && !create.isPending) create.mutate()
      }}
    >
      <div>
        <label htmlFor="survey-question" className="label-swiss block">Pregunta</label>
        <input id="survey-question" value={question} onChange={(e) => setQuestion(e.target.value)} className="uecg-field w-full" maxLength={200} placeholder="Ej. ¿Qué horario prefieres para la reunión?" />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label-swiss">Opciones</legend>
        {options.map((option, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              aria-label={`Opción ${i + 1}`}
              value={option}
              onChange={(e) => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))}
              className="uecg-field w-full"
              maxLength={80}
            />
            {options.length > 2 && (
              <IconButton label={`Quitar la opción ${i + 1}`} onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                <X className="h-4 w-4" />
              </IconButton>
            )}
          </div>
        ))}
        {repeated && <p className="text-caption text-uecg-danger">Hay dos opciones iguales.</p>}
        {options.length < MAX_OPTIONS && (
          <Button type="button" size="sm" variant="secondary" className="self-start" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOptions([...options, ''])}>
            Agregar opción
          </Button>
        )}
      </fieldset>

      <div>
        <label htmlFor="survey-closes" className="label-swiss block">Último día para responder</label>
        <DateField id="survey-closes" value={closesOn} onChange={(e) => setClosesOn(e.target.value)} min={inBolivia()} max={inBolivia(MAX_DAYS)} wrapperClassName="w-full" />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label-swiss">A quién se pregunta</legend>
        {[
          { id: 'ALL', label: 'Familias de todo el colegio' },
          ...(levels.length > 1 ? levels.map((l) => ({ id: l, label: `Solo ${levelLabel(l)}` })) : []),
          { id: 'PICK', label: 'Elegir cursos' },
        ].map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2 border border-uecg-line px-3 py-2.5 text-xs font-bold text-uecg-text">
            <input type="radio" name="survey-audience" checked={audience === o.id} onChange={() => setAudience(o.id)} className="h-4 w-4 accent-uecg-blue" />
            {o.label}
          </label>
        ))}
        {audience === 'PICK' && (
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

      <Button type="submit" loading={create.isPending} loadingText="Publicando…" disabled={!canSubmit}>
        Publicar y avisar a los tutores
      </Button>
      <p className="text-caption leading-relaxed text-uecg-gray">
        Cada tutor responde una sola vez, en anónimo: verás cuántos eligieron cada opción, desde que haya {minAnswers} respuestas, pero no
        quién. Una encuesta publicada no se edita.
      </p>
    </form>
  )
}
