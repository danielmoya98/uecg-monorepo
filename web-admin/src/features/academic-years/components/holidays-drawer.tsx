import { useState } from 'react'
import { CalendarOff, Plus, Repeat, Trash2 } from 'lucide-react'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { useHolidaysData } from '../hooks/use-holidays-data'
import type { AcademicYearData } from '../types/academic-years.types'
import { confirm, Spinner, Button, DateField } from '@/shared/ui'

interface HolidaysDrawerProps {
  isOpen: boolean
  onClose: () => void
  academicYear: AcademicYearData | null
}

const formatDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-BO', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default function HolidaysDrawer({ isOpen, onClose, academicYear }: HolidaysDrawerProps) {
  const { holidays, isLoading, createHoliday, isCreating, removeHoliday, isRemoving } =
    useHolidaysData(academicYear?.id, isOpen)
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [isRecurring, setIsRecurring] = useState(false)

  const min = academicYear?.startDate?.slice(0, 10)
  const max = academicYear?.endDate?.slice(0, 10)
  const canSubmit = name.trim().length >= 3 && !!date && !isCreating

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || !academicYear) return
    createHoliday(
      { name: name.trim(), date, academicYearId: academicYear.id, isRecurring },
      {
        onSuccess: () => {
          setName('')
          setDate('')
          setIsRecurring(false)
        },
      },
    )
  }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={`Feriados ${academicYear?.year ?? ''}`}
      kicker="Calendario Escolar"
      icon={<CalendarOff className="w-5 h-5 text-white" />}
      headerVariant="dark"
      isSubmitting={isCreating || isRemoving}
      maxWidth="max-w-[480px]"
    >
      <DrawerBody className="flex flex-col gap-6">
        <p className="text-micro font-bold uppercase tracking-widest leading-relaxed text-uecg-gray bg-blue-50 border border-uecg-line p-3">
          Los feriados y días no lectivos no cuentan como inasistencia y se muestran a los padres en la app móvil.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-uecg-line bg-gray-50 p-4">
          <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2">
            <Plus className="w-4 h-4 text-uecg-blue" /> Nuevo feriado
          </h3>
          <div>
            <label htmlFor="holiday-name" className="text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block">
              Motivo
            </label>
            <input
              id="holiday-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Día del Trabajo"
              maxLength={100}
              className="uecg-field w-full font-bold"
            />
          </div>
          <div>
            <label htmlFor="holiday-date" className="text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block">
              Fecha
            </label>
            <DateField
              id="holiday-date"
              value={date}
              min={min}
              max={max}
              onChange={(e) => setDate(e.target.value)}
              className="font-bold" wrapperClassName="w-full"
            />
          </div>
          <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="h-4 w-4 accent-uecg-blue"
            />
            Se repite todos los años
          </label>
          <Button type="submit" variant="primary" size="lg" disabled={!canSubmit} loading={isCreating} loadingText="Registrando…">
            Registrar feriado
          </Button>
        </form>

        <div className="flex flex-col gap-2">
          <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark border-b border-uecg-line pb-2">
            Registrados ({holidays.length})
          </h3>
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Spinner size="lg" className="text-uecg-blue" />
            </div>
          ) : holidays.length === 0 ? (
            <p className="py-10 text-center text-caption font-black uppercase tracking-widest text-uecg-gray">
              Sin feriados registrados
            </p>
          ) : (
            holidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-3 border border-uecg-line bg-white p-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-black uppercase tracking-wide text-uecg-dark">{h.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    {formatDate(h.date)}
                    {h.isRecurring && (
                      <span className="inline-flex items-center gap-1 text-uecg-blue">
                        <Repeat className="w-3 h-3" /> Anual
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: `¿Eliminar el feriado «${h.name}»?`,
                      description: 'Dejará de figurar en el calendario y en las apps de tutores y estudiantes.',
                      tone: 'danger',
                      confirmLabel: 'Eliminar feriado',
                    })
                    if (ok) removeHoliday(h.id)
                  }}
                  disabled={isRemoving}
                  className="shrink-0 p-2 text-uecg-gray transition-colors hover:text-red-600 disabled:opacity-40 cursor-pointer"
                  aria-label={`Eliminar ${h.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </DrawerBody>
    </DrawerShell>
  )
}
