import { useState } from 'react'
import { CalendarHeart, Plus, Trash2 } from 'lucide-react'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { Button, DateField, SkeletonList, SwissFormSelect } from '@/shared/ui'
import { useSchoolEvents } from '../hooks/use-school-events'
import type { AcademicYearData, SchoolEventAudience } from '../types/academic-years.types'

interface SchoolEventsDrawerProps {
  onClose: () => void
  /** Gestión abierta; `null` cierra el panel. */
  academicYear: AcademicYearData | null
}

const AUDIENCES: { value: SchoolEventAudience; label: string }[] = [
  { value: 'ALL', label: 'Todo el colegio' },
  { value: 'FAMILIES', label: 'Tutores y estudiantes' },
  { value: 'TEACHERS', label: 'Docentes y Dirección' },
]
const LABEL = 'text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block'
const EMPTY = { name: '', date: '', time: '', audience: 'ALL' as SchoolEventAudience }

const formatDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('es-BO', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
  })

export default function SchoolEventsDrawer({ onClose, academicYear }: SchoolEventsDrawerProps) {
  const { events, isLoading, isError, createEvent, isCreating, removeEvent, isRemoving } = useSchoolEvents(academicYear?.id)
  const [form, setForm] = useState(EMPTY)
  const canSubmit = form.name.trim().length >= 3 && !!form.date && !isCreating

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || !academicYear) return
    createEvent(
      { ...form, name: form.name.trim(), time: form.time || undefined, academicYearId: academicYear.id },
      { onSuccess: () => setForm(EMPTY) },
    )
  }

  return (
    <DrawerShell
      isOpen={!!academicYear}
      onClose={onClose}
      title={`Eventos ${academicYear?.year ?? ''}`}
      kicker="Calendario Escolar"
      icon={<CalendarHeart className="w-5 h-5 text-white" />}
      headerVariant="dark"
      isSubmitting={isCreating || isRemoving}
      maxWidth="max-w-[480px]"
    >
      <DrawerBody className="flex flex-col gap-6">
        <p className="text-caption leading-relaxed text-uecg-gray bg-blue-50 border border-uecg-line p-3">
          El día anterior, cada persona recibe un recordatorio en la app. La hora se elige en Configuración → «Fichas RUDE y
          asistencia». Un evento no suspende clases: para eso usa Feriados o Temporadas.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-uecg-line bg-gray-50 p-4">
          <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2">
            <Plus className="w-4 h-4 text-uecg-blue" /> Nuevo evento
          </h3>
          <div>
            <label htmlFor="event-name" className={LABEL}>
              Evento
            </label>
            <input
              id="event-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ej. Entrega de boletines"
              maxLength={100}
              className="uecg-field w-full font-bold"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-date" className={LABEL}>
                Fecha
              </label>
              <DateField
                id="event-date"
                value={form.date}
                min={academicYear?.startDate?.slice(0, 10)}
                max={academicYear?.endDate?.slice(0, 10)}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="font-bold"
                wrapperClassName="w-full"
              />
            </div>
            <div>
              <label htmlFor="event-time" className={LABEL}>
                Hora (opcional)
              </label>
              <input
                id="event-time"
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="uecg-field w-full font-bold"
              />
            </div>
          </div>
          <div>
            <label htmlFor="event-audience" className={LABEL}>
              A quién se avisa
            </label>
            <SwissFormSelect
              id="event-audience"
              options={AUDIENCES}
              searchable={false}
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value as SchoolEventAudience })}
            />
          </div>
          <Button type="submit" variant="primary" size="lg" disabled={!canSubmit} loading={isCreating} loadingText="Anotando…">
            Anotar evento
          </Button>
        </form>

        <div className="flex flex-col gap-2">
          <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark border-b border-uecg-line pb-2">
            Anotados ({events.length})
          </h3>
          {isLoading ? (
            <SkeletonList rows={4} label="Cargando eventos" />
          ) : isError ? (
            <p className="py-10 text-center text-caption text-uecg-danger">No se pudieron cargar los eventos. Vuelve a abrir el panel.</p>
          ) : events.length === 0 ? (
            <p className="py-10 text-center text-caption font-black uppercase tracking-widest text-uecg-gray">Sin eventos anotados</p>
          ) : (
            events.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 border border-uecg-line bg-white p-3">
                <div className="min-w-0">
                  <p className="break-words text-xs font-black tracking-wide text-uecg-dark">{e.name}</p>
                  <p className="mt-0.5 text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    {formatDate(e.date)}
                    {e.time && ` · ${e.time}`} · {AUDIENCES.find((a) => a.value === e.audience)?.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeEvent(e)}
                  disabled={isRemoving}
                  className="shrink-0 p-2 text-uecg-gray transition-colors hover:text-red-600 disabled:opacity-40 cursor-pointer"
                  aria-label={`Eliminar ${e.name}`}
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
