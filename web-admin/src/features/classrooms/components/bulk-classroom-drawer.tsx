import { useState, useEffect, useRef } from 'react'
import { Layers, MapPin } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import { ClassroomsService } from '../api/classrooms.service'
import { InstitutionsService } from '@/features/institutions/api/institutions.service'
import { PhysicalSpacesService } from '@/features/physical-spaces'
import {
  SCHOOL_GRADES,
  GRADE_DISPLAY_MAP,
  type SchoolGrade,
  type BulkClassroomPayload,
} from '../types/classrooms.types'
import { Spinner, Button, SwissFormSelect } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'


interface BulkClassroomDrawerProps {
  isOpen: boolean
  onClose: () => void
  activeYearId?: string
}

const LEVEL_LABELS: Record<string, string> = {
  INICIAL: 'Inicial',
  PRIMARIA: 'Primaria',
  SECUNDARIA: 'Secundaria',
}

const SHIFT_LABELS: Record<string, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
}

const SECTIONS = ['A', 'B', 'C', 'D', 'E']

export const BulkClassroomDrawer = ({
  isOpen,
  onClose,
  activeYearId,
}: BulkClassroomDrawerProps) => {
  const queryClient = useQueryClient()
  const drawerRef = useRef<HTMLDivElement>(null)

  // 1. Consultas de Datos de Apoyo
  const { data: institution, isLoading: isLoadingInst } = useQuery({
    queryKey: ['currentInstitution'],
    queryFn: InstitutionsService.getCurrent,
    enabled: isOpen,
  })

  const isFixedBaseMode = institution?.schedulingMode === 'FIXED_BASE'

  const { data: spaces } = useQuery({
    queryKey: ['physicalSpaces'],
    queryFn: () => PhysicalSpacesService.getAll(undefined, true),
    enabled: isOpen && isFixedBaseMode,
  })

  const allowedLevels: string[] = institution?.levels || []
  const allowedShifts: string[] = institution?.shifts || []
  const activeSpaces = spaces || []

  // 2. Estados Locales de Formulario Masivo
  const [level, setLevel] = useState<string>('')
  const [shift, setShift] = useState<string>('')
  const [section, setSection] = useState('A')
  const [selectedGrades, setSelectedGrades] = useState<string[]>([])
  const [capacities, setCapacities] = useState<Record<string, number>>({})
  const [baseRooms, setBaseRooms] = useState<Record<string, string>>({})

  const availableGrades: SchoolGrade[] = SCHOOL_GRADES.map((g) => g.value)

  // Inicializar nivel y turno por defecto
  useResetOnChange([isOpen, allowedLevels, allowedShifts, level, shift], () => {
    if (isOpen) {
      if (allowedLevels.length > 0 && !level) setLevel(allowedLevels[0])
      if (allowedShifts.length > 0 && !shift) setShift(allowedShifts[0])
    }
  }, { immediate: true })

  // Limpiar estados al cerrar
  useResetOnChange([isOpen], () => {
    if (!isOpen) {
      setSelectedGrades([])
      setCapacities({})
      setBaseRooms({})
      setSection('A')
    }
  })

  // Gestores de cambio
  const handleToggleGrade = (grade: string) => {
    if (selectedGrades.includes(grade)) {
      setSelectedGrades((prev) => prev.filter((g) => g !== grade))
      const newCaps = { ...capacities }
      delete newCaps[grade]
      setCapacities(newCaps)

      const newRooms = { ...baseRooms }
      delete newRooms[grade]
      setBaseRooms(newRooms)
    } else {
      setSelectedGrades([...selectedGrades, grade])
      setCapacities({ ...capacities, [grade]: 35 })
      setBaseRooms({ ...baseRooms, [grade]: '' })
    }
  }

  const handleSelectAll = () => {
    if (selectedGrades.length === availableGrades.length) {
      setSelectedGrades([])
      setCapacities({})
      setBaseRooms({})
    } else {
      setSelectedGrades([...availableGrades])
      const newCaps: Record<string, number> = {}
      const newRooms: Record<string, string> = {}
      availableGrades.forEach((g) => {
        newCaps[g] = 35
        newRooms[g] = ''
      })
      setCapacities(newCaps)
      setBaseRooms(newRooms)
    }
  }

  const handleCapacityChange = (grade: string, value: string) => {
    const num = parseInt(value)
    setCapacities({ ...capacities, [grade]: isNaN(num) ? 0 : num })
  }

  const handleRoomChange = (grade: string, value: string) => {
    setBaseRooms({ ...baseRooms, [grade]: value })
  }

  // 3. Mutación
  const bulkMutation = useMutation({
    mutationFn: (payload: BulkClassroomPayload) => ClassroomsService.createBulk(payload),
    onSuccess: (data) => {
      if (data.createdCount > 0) {
        toast.success(`Éxito: ${data.message}`)
      } else {
        toast.warning('No se creó ningún curso (es posible que ya existieran).')
      }
      queryClient.invalidateQueries({ queryKey: ['classrooms'] })
      onClose()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al procesar la creación masiva')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  const handleSave = () => {
    if (!activeYearId) return toast.error('No hay una gestión escolar activa.')
    if (selectedGrades.length === 0) return toast.error('Seleccione al menos un grado.')

    const payload: BulkClassroomPayload = {
      academicYearId: activeYearId,
      level: level as BulkClassroomPayload['level'],
      shift: shift as BulkClassroomPayload['shift'],
      classrooms: selectedGrades.map((grade) => ({
        grade,
        section,
        capacity: capacities[grade] || 35,
        baseRoomId: isFixedBaseMode && baseRooms[grade] ? baseRooms[grade] : null,
      })),
    }

    bulkMutation.mutate(payload)
  }

  const isProcessing = bulkMutation.isPending

  // 4. Accesibilidad: Focus Trapping y Teclado
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape: lo maneja DrawerShell (respeta isSubmitting).
      if (e.key === 'Tab') {
        if (!drawerRef.current) return
        const focusableElements = drawerRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        const firstElement = focusableElements[0] as HTMLElement
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus()
            e.preventDefault()
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus()
            e.preventDefault()
          }
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    const previousFocus = document.activeElement as HTMLElement

    setTimeout(() => {
      const firstInput = drawerRef.current?.querySelector('button:not([disabled])') as HTMLElement
      firstInput?.focus()
    }, 100)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus()
    }
  }, [isOpen, onClose, isProcessing])

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Creación Masiva"
      kicker="Estructura Académica"
      icon={<Layers className="w-5 h-5 text-white" />}
      headerVariant="default"
      isSubmitting={isProcessing}
      maxWidth="max-w-[460px]"
    >
      {/* Contenido / Cuerpo con Scroll */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-5 custom-scrollbar">
              {isLoadingInst && (
                <div className="flex items-center gap-2 text-uecg-blue bg-blue-50 p-3 text-micro font-bold uppercase tracking-widest border border-blue-100">
                  <Spinner size="md" label="" /> Cargando configuración del RUE...
                </div>
              )}
              {allowedLevels.length === 0 && !isLoadingInst && (
                <div className="bg-yellow-50 border border-yellow-200 p-3 text-micro uppercase font-bold text-yellow-700 tracking-widest leading-relaxed">
                  ⚠️ No se han configurado los niveles o turnos en el módulo de Institución.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-micro font-black text-uecg-gray uppercase tracking-widest leading-none">Nivel Educativo</label>
                  <SwissFormSelect
                    aria-label="Nivel educativo"
                    value={level}
                    onChange={(e) => {
                      setLevel(e.target.value)
                      setSelectedGrades([])
                      setCapacities({})
                      setBaseRooms({})
                    }}
                    options={allowedLevels.map((l) => ({ value: l, label: LEVEL_LABELS[l] || l }))}
                    placeholder="Seleccione Nivel"
                    disabled={isProcessing || allowedLevels.length === 0}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-micro font-black text-uecg-gray uppercase tracking-widest leading-none">Turno RUE</label>
                  <SwissFormSelect
                    aria-label="Turno"
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    options={allowedShifts.map((s) => ({ value: s, label: SHIFT_LABELS[s] || s }))}
                    placeholder="Seleccione Turno"
                    disabled={isProcessing || allowedShifts.length === 0}
                  />
                </div>
                <div className="flex flex-col gap-1.5 col-span-2">
                  <label className="text-micro font-black text-uecg-gray uppercase tracking-widest leading-none">Paralelo Común a Crear</label>
                  <SwissFormSelect
                    aria-label="Paralelo a crear"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    options={SECTIONS.map((s) => ({ value: s, label: `Paralelo "${s}"` }))}
                    placeholder="Seleccione Paralelo"
                    disabled={isProcessing}
                  />
                </div>
              </div>

              <hr className="border-uecg-line" />

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <label className="text-micro font-black text-uecg-gray uppercase tracking-widest leading-none">Selección de Grados</label>
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    disabled={isProcessing || allowedLevels.length === 0}
                    className="text-micro font-bold uppercase tracking-widest text-uecg-blue hover:text-uecg-dark transition-colors outline-none cursor-pointer"
                  >
                    {selectedGrades.length === availableGrades.length && availableGrades.length > 0
                      ? 'Desmarcar Todos'
                      : 'Seleccionar Todos'}
                  </button>
                </div>

                <div className="flex flex-col gap-3 pb-4">
                  {availableGrades.map((grade) => {
                    const isSelected = selectedGrades.includes(grade)
                    return (
                      <div
                        key={grade}
                        className={`flex flex-col p-3 border transition-colors shadow-sm ${
                          isSelected
                            ? 'border-uecg-blue bg-blue-50/10'
                            : 'border-uecg-line bg-white hover:border-uecg-blue/50'
                        }`}
                      >
                        <label className="flex items-center gap-3 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleGrade(grade)}
                            disabled={isProcessing}
                            className="w-5 h-5 appearance-none border border-uecg-line bg-white checked:bg-uecg-blue checked:border-uecg-blue transition-all cursor-pointer disabled:cursor-not-allowed"
                            aria-label={`Seleccionar grado ${grade}`}
                          />
                          <span
                            className={`text-xs font-bold uppercase tracking-widest ${
                              isSelected ? 'text-uecg-blue font-black' : 'text-uecg-text'
                            }`}
                          >
                            {GRADE_DISPLAY_MAP[grade] || grade} ({SCHOOL_GRADES.find((g) => g.value === grade)?.shortLabel || grade})
                          </span>
                        </label>

                        {isSelected && (
                          <div className="flex gap-3 mt-3 pt-3 border-t border-uecg-line/50 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="flex flex-col gap-1 w-20 shrink-0">
                              <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest">
                                Cupos
                              </span>
                              <input
                                type="number"
                                value={capacities[grade] === 0 ? '' : capacities[grade]}
                                onChange={(e) => handleCapacityChange(grade, e.target.value)}
                                disabled={isProcessing}
                                min={10}
                                max={50}
                                className="uecg-field w-full text-center font-black"
                              />
                            </div>

                            {isFixedBaseMode && (
                              <div className="flex flex-col gap-1 flex-1">
                                <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest flex items-center gap-1">
                                  <MapPin className="w-2.5 h-2.5" /> Aula Base (Opcional)
                                </span>
                                <SwissFormSelect
                                  aria-label="Aula base"
                                  value={baseRooms[grade] || ''}
                                  onChange={(e) => handleRoomChange(grade, e.target.value)}
                                  options={[
                                    { value: '', label: '-- Sin Asignar --' },
                                    ...activeSpaces.map((s) => ({
                                      value: s.id,
                                      label: s.name,
                                    })),
                                  ]}
                                  placeholder="-- Seleccionar --"
                                  disabled={isProcessing || activeSpaces.length === 0}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer de Cajón */}
            <div className="p-5 border-t border-uecg-line bg-gray-50 flex gap-4 shrink-0">
              <Button variant="secondary" size="lg"
                onClick={onClose}
                disabled={isProcessing} className="flex-1"
              >
                Cancelar
              </Button>
              <Button variant="primary" size="lg"
                onClick={handleSave}
                disabled={isProcessing || selectedGrades.length === 0 || allowedLevels.length === 0} className="flex-1"
              >
                {isProcessing ? (
                  <Spinner size="sm" label="" />
                ) : (
                  <Layers className="w-3.5 h-3.5" />
                )}
                {isProcessing ? 'Procesando...' : `Crear ${selectedGrades.length} Cursos`}
              </Button>
            </div>
    </DrawerShell>
  )
}
export default BulkClassroomDrawer

