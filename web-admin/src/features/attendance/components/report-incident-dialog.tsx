import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ShieldAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { DisciplineService } from '@/features/discipline/api/discipline.service'
import { Spinner, Button, IconButton, SwissTextarea } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'
import { Tooltip } from '@/shared/ui/tooltip'

const FAULTS = [
  { id: 'LEVE', label: 'Leve', hint: 'Interrumpir la clase, no traer material…' },
  { id: 'GRAVE', label: 'Grave', hint: 'Faltar el respeto, agredir verbalmente…' },
  { id: 'MUY_GRAVE', label: 'Muy grave', hint: 'Agresión física, acoso, daño grave…' },
] as const

interface Props {
  student: { id: string; name: string } | null
  onClose: () => void
}

/**
 * Reporte rápido de conducta desde la lista de asistencia. El docente solo
 * describe lo ocurrido: Regencia/Dirección deciden la sanción.
 */
export function ReportIncidentDialog({ student, onClose }: Props) {
  const [faultType, setFaultType] = useState<(typeof FAULTS)[number]['id']>('LEVE')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('Aula')

  const { data: year } = useQuery({
    queryKey: ['current-academic-year-id'],
    queryFn: async () => {
      const res = await AcademicYearsService.getCurrent()
      return res?.id
    },
    enabled: !!student,
  })

  const mutation = useMutation({
    mutationFn: () =>
      DisciplineService.createRecord({
        studentId: student!.id,
        academicYearId: year!,
        faultType,
        title: title.trim(),
        description: description.trim(),
        location: location.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Incidente reportado a Regencia')
      setTitle('')
      setDescription('')
      onClose()
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'No se pudo registrar el reporte'))
    },
  })

  if (!student) return null
  const canSend = !!year && title.trim().length >= 3 && description.trim().length >= 10 && !mutation.isPending

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 sm:p-4">
      <div className="bg-white w-full sm:max-w-md max-h-[92vh] overflow-y-auto border border-uecg-line shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-uecg-line bg-uecg-dark text-white">
          <div className="min-w-0">
            <span className="text-micro font-black uppercase tracking-widest text-gray-300 flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> Reporte de conducta
            </span>
            <h2 className="text-sm font-black uppercase tracking-tight truncate">{student.name}</h2>
          </div>
          <IconButton label="Cerrar" variant="inverse" size="xs" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-1.5">
            {FAULTS.map((f) => (
              <Tooltip key={f.id} content={f.hint}>
                <button
                  type="button"
                  onClick={() => setFaultType(f.id)}
                  aria-pressed={faultType === f.id}
                  className={`py-2.5 border text-micro font-black uppercase tracking-widest cursor-pointer ${
                    faultType === f.id ? 'bg-uecg-blue text-white border-uecg-blue' : 'border-uecg-line text-uecg-dark'
                  }`}
                >
                  {f.label}
                </button>
              </Tooltip>
            ))}
          </div>
          <p className="text-caption text-uecg-gray -mt-2">{FAULTS.find((f) => f.id === faultType)?.hint}</p>

          <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
            Resumen
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120}
              placeholder="Ej. Interrumpió la clase reiteradamente"
              className="uecg-field normal-case tracking-normal" />
          </label>
          <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
            ¿Qué ocurrió? (mín. 10 caracteres)
            <SwissTextarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4}
              className="uecg-field normal-case tracking-normal resize-none" />
          </label>
          <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
            Lugar
            <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80}
              className="uecg-field normal-case tracking-normal" />
          </label>
          <p className="text-micro text-uecg-gray">
            Regencia y Dirección verán este reporte y decidirán la medida. No se notifica a los padres desde aquí.
          </p>
        </div>

        <div className="flex gap-3 px-5 py-4 border-t border-uecg-line bg-gray-50">
          <button type="button" onClick={onClose}
            className="flex-1 py-3 border border-uecg-line text-caption font-black uppercase tracking-widest cursor-pointer hover:bg-white">
            Cancelar
          </button>
          <Button variant="primary" size="lg" disabled={!canSend} onClick={() => mutation.mutate()} className="flex-1">
            {mutation.isPending && <Spinner size="md" label="" />} Enviar reporte
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
