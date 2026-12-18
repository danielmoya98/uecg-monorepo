import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileDown, X } from 'lucide-react'
import {
  useAttendanceExportOptions,
  useAttendanceSheetExport,
  type AttendanceRangeType,
} from '../hooks/use-attendance-sheet-export'
import { Spinner, Button, DateField, IconButton } from '@/shared/ui'
import { shiftLabel } from '@/shared/lib/shift-label'
import { levelClasses } from '@/shared/lib/level-colors'

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const RANGES: Array<{ id: AttendanceRangeType; label: string; hint: string }> = [
  { id: 'DAY', label: 'Un día', hint: 'La asistencia de la fecha elegida.' },
  { id: 'WEEK', label: 'Semana', hint: 'Lunes a viernes de la semana que contiene la fecha.' },
  { id: 'MONTH', label: 'Mes', hint: 'Todos los días hábiles del mes de la fecha.' },
  { id: 'RANGE', label: 'Rango', hint: 'Entre dos fechas (hasta 42 días).' },
]

interface Props {
  open: boolean
  onClose: () => void
  /** Preselecciona un curso (por ejemplo, el de la clase que se está tomando) */
  defaultClassroomId?: string
}

/**
 * Exportación de la planilla de asistencia. Docente: solo sus cursos y clases;
 * Dirección: todos los cursos. El alcance real lo impone el API.
 */
export function AttendanceExportDialog({ open, onClose, defaultClassroomId }: Props) {
  const { data: workingYear } = useWorkingYear()
  const { data: options, isLoading } = useAttendanceExportOptions(open && !!workingYear?.id, workingYear?.id)
  const { isExporting, exportSheet } = useAttendanceSheetExport()

  const [range, setRange] = useState<AttendanceRangeType>('MONTH')
  const [date, setDate] = useState(todayStr())
  const [from, setFrom] = useState(todayStr())
  const [to, setTo] = useState(todayStr())
  const [selected, setSelected] = useState<string[] | null>(null)

  const classrooms = useMemo(() => options?.classrooms ?? [], [options])
  // null = por defecto (el curso de la clase actual, o todos si no hay)
  const effective =
    selected ?? (defaultClassroomId && classrooms.some((c) => c.id === defaultClassroomId)
      ? [defaultClassroomId]
      : classrooms.map((c) => c.id))

  if (!open) return null

  const toggle = (id: string) =>
    setSelected(effective.includes(id) ? effective.filter((x) => x !== id) : [...effective, id])

  const invalidRange = range === 'RANGE' && (!from || !to || to < from)
  const canSubmit = effective.length > 0 && !invalidRange && !isExporting

  const submit = async () => {
    const ok = await exportSheet({
      range,
      ...(range === 'RANGE' ? { from, to } : { date }),
      classroomIds: effective.length === classrooms.length ? [] : effective,
      academicYearId: workingYear?.id,
    })
    if (ok) onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-y-auto border border-uecg-line shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-uecg-line bg-uecg-dark text-white">
          <div>
            <span className="text-micro font-black uppercase tracking-widest text-gray-300 block">
              Planilla oficial
            </span>
            <h2 className="text-lg font-black uppercase tracking-tight">Exportar asistencia en PDF</h2>
          </div>
          <IconButton label="Cerrar" variant="inverse" size="xs" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* Período */}
          <div className="flex flex-col gap-2">
            <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">1. Período</span>
            <div className="grid grid-cols-4 gap-1.5">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRange(r.id)}
                  aria-pressed={range === r.id}
                  className={`py-2.5 border text-micro font-black uppercase tracking-widest cursor-pointer ${
                    range === r.id
                      ? 'bg-uecg-blue text-white border-uecg-blue'
                      : 'bg-white text-uecg-dark border-uecg-line hover:border-uecg-blue'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <p className="text-caption text-uecg-gray">{RANGES.find((r) => r.id === range)?.hint}</p>

            {range === 'RANGE' ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
                  Desde
                  <DateField value={from} onChange={(e) => setFrom(e.target.value)}
                    className="font-normal normal-case tracking-normal" />
                </label>
                <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
                  Hasta
                  <DateField value={to} min={from} onChange={(e) => setTo(e.target.value)}
                    className="font-normal normal-case tracking-normal" />
                </label>
              </div>
            ) : (
              <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
                {range === 'DAY' ? 'Fecha' : range === 'WEEK' ? 'Cualquier día de la semana' : 'Cualquier día del mes'}
                <DateField value={date} onChange={(e) => setDate(e.target.value)}
                  className="font-normal normal-case tracking-normal" />
              </label>
            )}
            {invalidRange && (
              <p className="text-caption font-bold text-red-600">La fecha final no puede ser anterior a la inicial.</p>
            )}
          </div>

          {/* Cursos */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                2. Cursos {options?.scope === 'OWN' && '(solo los tuyos)'}
              </span>
              {classrooms.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelected(effective.length === classrooms.length ? [] : classrooms.map((c) => c.id))
                  }
                  className="text-micro font-black uppercase tracking-widest text-uecg-blue cursor-pointer"
                >
                  {effective.length === classrooms.length ? 'Quitar todos' : 'Seleccionar todos'}
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="p-6 text-center text-caption text-uecg-gray flex items-center justify-center gap-2">
                <Spinner size="md" label="" /> Cargando cursos...
              </div>
            ) : classrooms.length === 0 ? (
              <p className="p-4 border border-uecg-line text-caption text-uecg-gray">
                No hay cursos disponibles para exportar.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto border border-uecg-line p-1.5">
                {classrooms.map((c) => {
                  const on = effective.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggle(c.id)}
                      aria-pressed={on}
                      className={`text-left px-3 py-2 border text-caption cursor-pointer ${
                        on ? 'border-uecg-blue bg-blue-50 text-uecg-dark' : 'border-uecg-line text-uecg-gray hover:border-gray-400'
                      }`}
                    >
                      <span className="font-black uppercase block">{c.label}</span>
                      <span className="text-micro inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className={`w-2 h-2 shrink-0 ${levelClasses(c.level, 'dot')}`} />
                        {c.level} · {shiftLabel(c.shift)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 px-5 py-4 border-t border-uecg-line bg-gray-50">
          <button type="button" onClick={onClose}
            className="flex-1 py-3 border border-uecg-line text-caption font-black uppercase tracking-widest cursor-pointer hover:bg-white">
            Cancelar
          </button>
          <Button variant="primary" size="lg" onClick={submit} disabled={!canSubmit} className="flex-1">
            {isExporting ? <Spinner size="md" label="" /> : <FileDown className="w-4 h-4" />}
            Descargar PDF
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
