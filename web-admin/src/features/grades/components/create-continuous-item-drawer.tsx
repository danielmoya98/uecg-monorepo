import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from 'sonner'
import { DrawerShell, DrawerBody, DrawerActions } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import type { AssessmentDimension, ContinuousItemKind, CreateContinuousItemPayload } from '../types/grades.types'
import { Spinner, Button, DateField, SwissTextarea } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

interface CreateContinuousItemDrawerProps {
  isOpen: boolean
  onClose: () => void
  teacherAssignmentId: string
  trimesterId: string
  defaultDimension?: AssessmentDimension
}

const DIMENSION_CONFIG: Record<AssessmentDimension, { name: string; maxWeight: number; color: string; desc: string }> = {
  SER: {
    name: 'SER',
    maxWeight: 10,
    color: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    desc: 'Valores, principios socio-comunitarios, puntualidad, respeto, solidaridad.',
  },
  SABER: {
    name: 'SABER',
    maxWeight: 45,
    color: 'bg-blue-100 text-blue-800 border-blue-300',
    desc: 'Evaluaciones teóricas, exámenes objetivos, comprensión de conceptos, análisis.',
  },
  HACER: {
    name: 'HACER',
    maxWeight: 40,
    color: 'bg-purple-100 text-purple-800 border-purple-300',
    desc: 'Prácticas de aula, experimentos, cuadernos, trabajos prácticos, producción.',
  },
  AUTOEVALUACION: {
    name: 'AUTOEVALUACIÓN',
    maxWeight: 5,
    color: 'bg-amber-100 text-amber-800 border-amber-300',
    desc: 'Autovaloración reflexiva del propio estudiante sobre su proceso de aprendizaje.',
  },
}

/** YYYY-MM-DD en hora local. */
const today = () => new Date().toLocaleDateString('en-CA')

export const CreateContinuousItemDrawer = ({
  isOpen,
  onClose,
  teacherAssignmentId,
  trimesterId,
  defaultDimension = 'SABER',
}: CreateContinuousItemDrawerProps) => {
  const queryClient = useQueryClient()
  const [dimension, setDimension] = useState<AssessmentDimension>(defaultDimension)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [maxScore, setMaxScore] = useState<number>(100)
  const [kind, setKind] = useState<ContinuousItemKind>('ACTIVITY')
  const [activityDate, setActivityDate] = useState(today())
  const [dueDate, setDueDate] = useState('')

  const createMutation = useMutation({
    mutationFn: (payload: CreateContinuousItemPayload) => GradesService.createContinuousItem(payload),
    onSuccess: () => {
      toast.success(
        kind === 'ACTIVITY' ? 'Actividad creada; se avisó a los estudiantes' : 'Valoración creada',
      )
      queryClient.invalidateQueries({ queryKey: ['continuous-items', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['continuous-summary', teacherAssignmentId, trimesterId] })
      onClose()
      setTitle('')
      setDescription('')
      setMaxScore(100)
      setKind('ACTIVITY')
      setActivityDate(today())
      setDueDate('')
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'Error al crear la actividad de evaluación'))
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.warning('Ingrese el título de la actividad')
      return
    }
    if (kind === 'ACTIVITY' && dueDate && dueDate < activityDate) {
      toast.warning('La fecha de entrega no puede ser anterior a la fecha de la actividad')
      return
    }

    createMutation.mutate({
      teacherAssignmentId,
      trimesterId,
      dimension,
      title: title.trim(),
      description: description.trim() || undefined,
      maxScore,
      kind,
      activityDate,
      dueDate: kind === 'ACTIVITY' && dueDate ? dueDate : undefined,
    })
  }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Actividad"
      kicker="CUADERNO PEDAGÓGICO"
    >
      <DrawerBody>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <fieldset>
          <legend className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Tipo *
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ['ACTIVITY', 'Actividad con entrega', 'Tarea o trabajo. Se avisa a los estudiantes y se registra quién entregó.'],
                ['ASSESSMENT', 'Valoración en clase', 'Examen, exposición u observación. Sin aviso a los estudiantes.'],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                type="button"
                key={value}
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className={`p-3 text-left border transition-all ${
                  kind === value
                    ? 'border-uecg-dark bg-uecg-dark text-white'
                    : 'border-uecg-line bg-gray-50 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <span className="text-xs font-black uppercase">{label}</span>
                <p className={`text-micro mt-1 leading-tight ${kind === value ? 'text-white/80' : 'text-gray-500'}`}>
                  {hint}
                </p>
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Dimensión Evaluativa (Ley 070) *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(DIMENSION_CONFIG) as AssessmentDimension[]).map((dimKey) => {
              const conf = DIMENSION_CONFIG[dimKey]
              const isSelected = dimension === dimKey
              return (
                <button
                  type="button"
                  key={dimKey}
                  onClick={() => setDimension(dimKey)}
                  className={`p-3 text-left border transition-all ${
                    isSelected
                      ? `${conf.color} border-current ring-1 ring-current font-black`
                      : 'border-uecg-line bg-gray-50 text-gray-700 hover:bg-gray-100 font-bold'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase">{conf.name}</span>
                    <span className="text-micro font-black">({conf.maxWeight} pts)</span>
                  </div>
                  <p className="text-micro text-gray-500 font-normal mt-1 leading-tight">
                    {conf.desc}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Título de la Actividad *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej: Evaluación Parcial Tema 2, Práctica de campo, etc."
            required
            className="uecg-field w-full font-bold"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
              Puntaje Máximo *
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={maxScore}
              onChange={(e) => setMaxScore(Number(e.target.value) || 100)}
              required
              className="uecg-field w-full font-bold tabular-nums"
            />
            <span className="text-micro text-gray-400 mt-1 block">
              Base de calificación (ej. 100 o 35 pts).
            </span>
          </div>

          <div>
            <label htmlFor="activity-date" className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
              {kind === 'ACTIVITY' ? 'Fecha de la actividad *' : 'Fecha de aplicación *'}
            </label>
            <DateField
              id="activity-date"
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              required
              className="font-bold" wrapperClassName="w-full"
            />
          </div>
        </div>

        {kind === 'ACTIVITY' && (
          <div>
            <label htmlFor="due-date" className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
              Fecha de entrega
            </label>
            <DateField
              id="due-date"
              value={dueDate}
              min={activityDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="font-bold" wrapperClassName="w-full"
            />
            <span className="text-micro text-gray-400 mt-1 block">
              Aparece en el aviso a los estudiantes. Sin subida de archivos: la entrega se registra en clase.
            </span>
          </div>
        )}

        <div>
          <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Descripción / Criterios Pedagógicos
          </label>
          <SwissTextarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Indicadores de logro, rúbrica o detalles de la tarea..."
            className="uecg-field w-full resize-none"
          />
        </div>

        <DrawerActions className="flex justify-end gap-2">
          <Button variant="secondary"
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button variant="dark"
            type="submit"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending && <Spinner size="sm" label="" />}
            Crear Actividad
          </Button>
        </DrawerActions>
      </form>
      </DrawerBody>
    </DrawerShell>
  )
}
