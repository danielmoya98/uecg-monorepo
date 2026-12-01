import { useEffect, useRef, useState } from 'react'
import { Calendar, ChevronDown } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Spinner } from '@/shared/ui'
import { useAppStore } from '../../../store/use-app-store'
import { useAcademicYearsList, useWorkingYear } from '@/features/academic-years/hooks/use-working-year'

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Activa',
  PLANNING: 'En planificación',
  CLOSED: 'Cerrada',
}
const STATUS_TONE: Record<string, string> = {
  ACTIVE: 'bg-uecg-blue text-white',
  PLANNING: 'bg-amber-100 text-amber-800',
  CLOSED: 'bg-uecg-surface text-uecg-gray',
}

/**
 * Gestión de trabajo de toda la web-admin: cursos, inscripciones, notas, carga
 * horaria y horarios muestran la gestión que se elige aquí.
 */
export default function YearSelector() {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const setSelectedYear = useAppStore((s) => s.setSelectedYear)
  const qc = useQueryClient()
  const years = useAcademicYearsList()
  const working = useWorkingYear()

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const list = [...(years.data ?? [])].sort((a, b) => b.year - a.year)

  return (
    <div className="relative" ref={dropdownRef} id="tour-year-selector" data-tour="tour-year-selector">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className="flex flex-col text-right focus:outline-none group px-2 cursor-pointer"
      >
        <span className="text-micro font-black uppercase tracking-widest text-uecg-gray mb-0.5">Gestión Escolar</span>
        <div className="flex items-center justify-end gap-1 text-uecg-blue transition-colors">
          <Calendar className="w-3.5 h-3.5" />
          <span className="font-black text-base leading-none tracking-tight">{working.data?.year ?? '…'}</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-3 w-60 border border-uecg-line bg-uecg-card shadow-2xl z-50">
          <div className="p-3 border-b border-uecg-line bg-uecg-surface">
            <p className="text-micro uppercase tracking-widest text-uecg-gray font-bold">Ver la gestión</p>
            <p className="mt-0.5 text-micro text-uecg-secondary normal-case">
              Cursos, inscripciones, notas, carga horaria y horarios muestran la gestión elegida.
            </p>
          </div>
          <div role="listbox" className="flex flex-col max-h-60 overflow-y-auto custom-scrollbar">
            {years.isLoading ? (
              <div className="p-4 flex justify-center">
                <Spinner size="md" label="" className="text-uecg-blue" />
              </div>
            ) : (
              list.map((y) => {
                const selected = working.data?.id === y.id
                return (
                  <button
                    key={y.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setSelectedYear(String(y.year), y.id)
                      setIsOpen(false)
                      // Las pantallas abiertas vuelven a pedir sus datos con la gestión nueva.
                      qc.invalidateQueries()
                    }}
                    className={`px-4 py-2.5 flex items-center justify-between text-left transition-colors border-l-4 cursor-pointer ${
                      selected
                        ? 'border-uecg-blue bg-uecg-surface-tint text-uecg-blue'
                        : 'border-transparent text-uecg-text hover:bg-uecg-surface hover:border-uecg-line'
                    }`}
                  >
                    <span className="text-xs font-black tracking-tight">{y.year}</span>
                    <span className={`text-micro px-1.5 py-0.5 uppercase font-bold tracking-widest ${STATUS_TONE[y.status] ?? ''}`}>
                      {STATUS_LABEL[y.status] ?? y.status}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
