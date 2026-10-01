import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import type { AssessmentDimension, CreateContinuousItemPayload } from '../types/grades.types'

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
  const [dueDate, setDueDate] = useState('')

  const createMutation = useMutation({
    mutationFn: (payload: CreateContinuousItemPayload) => GradesService.createContinuousItem(payload),
    onSuccess: () => {
      toast.success('Actividad de evaluación creada exitosamente')
      queryClient.invalidateQueries({ queryKey: ['continuous-items', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['continuous-summary', teacherAssignmentId, trimesterId] })
      onClose()
      setTitle('')
      setDescription('')
      setMaxScore(100)
      setDueDate('')
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Error al crear la actividad de evaluación')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.warning('Ingrese el título de la actividad')
      return
    }

    createMutation.mutate({
      teacherAssignmentId,
      trimesterId,
      dimension,
      title: title.trim(),
      description: description.trim() || undefined,
      maxScore,
      dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
    })
  }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Actividad de Evaluación"
      kicker="CUADERNO PEDAGÓGICO"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Dimensión Evaluativa (Ley 070) *
          </label>
          <div className="grid grid-cols-2 gap-2">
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
                    <span className="text-[10px] font-black">({conf.maxWeight} pts)</span>
                  </div>
                  <p className="text-[10px] text-gray-500 font-normal mt-1 leading-tight">
                    {conf.desc}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Título de la Actividad *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej: Evaluación Parcial Tema 2, Práctica de campo, etc."
            required
            className="w-full border border-uecg-line bg-white p-2.5 text-xs font-bold text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
              Puntaje Máximo *
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={maxScore}
              onChange={(e) => setMaxScore(Number(e.target.value) || 100)}
              required
              className="w-full border border-uecg-line bg-white p-2.5 text-xs font-bold text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark tabular-nums"
            />
            <span className="text-[10px] text-gray-400 mt-1 block">
              Base de calificación (ej. 100 o 35 pts).
            </span>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
              Fecha de Aplicación / Entrega
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full border border-uecg-line bg-white p-2.5 text-xs font-bold text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
            Descripción / Criterios Pedagógicos
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Indicadores de logro, rúbrica o detalles de la tarea..."
            className="w-full border border-uecg-line bg-white p-2.5 text-xs text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-uecg-line mt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-uecg-line text-xs font-black uppercase tracking-wider text-gray-600 hover:bg-gray-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="px-5 py-2 bg-uecg-dark text-white text-xs font-black uppercase tracking-wider hover:bg-uecg-blue transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {createMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Crear Actividad
          </button>
        </div>
      </form>
    </DrawerShell>
  )
}
