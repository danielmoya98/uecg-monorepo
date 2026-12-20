import { useEffect, useMemo, useRef } from 'react'
import { Trash2, AlertTriangle, MapPin, UserCheck, Layers } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { DrawerShell, DrawerActions } from '@/shared/ui/drawer-shell'
import { classroomFormSchema, type ClassroomFormValues } from '../schemas/classroom.schema'
import { ClassroomsService } from '../api/classrooms.service'
import { UsersService } from '@/features/users/api/users.service'
import { InstitutionsService } from '@/features/institutions/api/institutions.service'
import { PhysicalSpacesService } from '@/features/physical-spaces'
import {
  SCHOOL_GRADES,
  GRADE_DISPLAY_MAP,
  type Classroom,
  type ClassroomPayload,
} from '../types/classrooms.types'
import { Spinner, Button, SwissFormSelect } from '@/shared/ui'
import type { User } from '@/features/users/types/users.types'
import { useSaveAndClose } from '@/shared/hooks/use-save-feedback'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { formSaver } from '@/shared/lib/unsaved-changes'


interface ClassroomDrawerProps {
  isOpen: boolean
  onClose: () => void
  mode: 'create' | 'edit' | 'parallel' | 'delete'
  data?: Classroom | null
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

const LEVEL_NAMES: Record<string, string> = { INICIAL: 'Inicial', PRIMARIA: 'Primaria', SECUNDARIA: 'Secundaria' }

export const ClassroomDrawer = ({
  isOpen,
  onClose,
  mode,
  data,
  activeYearId,
}: ClassroomDrawerProps) => {
  const queryClient = useQueryClient()
  const drawerRef = useRef<HTMLDivElement>(null)

  // 1. Consultas de Datos de Apoyo
  const { data: institution } = useQuery({
    queryKey: ['currentInstitution'],
    queryFn: InstitutionsService.getCurrent,
    enabled: isOpen && mode !== 'delete',
  })

  const isFixedBaseMode = institution?.schedulingMode === 'FIXED_BASE'

  const { data: usersResult } = useQuery({
    queryKey: ['teachers_list'],
    queryFn: () => UsersService.getAll(1, 100, ''),
    enabled: isOpen && mode !== 'delete',
  })

  const { data: spaces } = useQuery({
    queryKey: ['physicalSpaces'],
    queryFn: () => PhysicalSpacesService.getAll(undefined, true),
    enabled: isOpen && mode !== 'delete' && isFixedBaseMode,
  })

  // Normalización
  const teachers = (() => {
    const list = usersResult?.data || usersResult || []
    return Array.isArray(list) ? list.filter((u: User) => u.role === 'DOCENTE') : []
  })()

  const activeSpaces = spaces || []
  const allowedLevels: string[] = useMemo(() => institution?.levels ?? [], [institution?.levels])
  const allowedShifts: string[] = useMemo(() => institution?.shifts ?? [], [institution?.shifts])

  // 2. React Hook Form
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isDirty },
  } = useForm<ClassroomFormValues>({
    mode: 'onTouched',
    resolver: zodResolver(classroomFormSchema),
    defaultValues: {
      capacity: 35,
      level: 'SECUNDARIA',
      shift: 'MANANA',
      grade: '',
      section: 'A',
      advisorId: null,
      baseRoomId: null,
    },
  })
  const watchedAdvisorId = useWatch({ control, name: 'advisorId' })
  const watchedBaseRoomId = useWatch({ control, name: 'baseRoomId' })
  const watchedGrade = useWatch({ control, name: 'grade' })
  const watchedLevel = useWatch({ control, name: 'level' })
  const watchedSection = useWatch({ control, name: 'section' })
  const watchedShift = useWatch({ control, name: 'shift' })

  const currentLevel = watchedLevel
  const currentShift = watchedShift
  const currentGrade = watchedGrade
  const currentSection = watchedSection
  const currentAdvisor = watchedAdvisorId
  const currentBaseRoom = watchedBaseRoomId

  const availableGrades = SCHOOL_GRADES;

  // 3. Sincronizar Form con datos recibidos en Edit/Delete
  useEffect(() => {
    if (isOpen && data && (mode === 'edit' || mode === 'delete')) {
      reset({
        level: data.level,
        shift: data.shift,
        grade: data.grade,
        section: data.section,
        capacity: data.capacity,
        advisorId: data.advisor?.id || null,
        baseRoomId: data.baseRoom?.id || null,
      })
    } else if (isOpen && data && mode === 'parallel') {
      // Nuevo paralelo: mismo grado, nivel, turno y cupo; la letra siguiente; sin asesor ni aula fija.
      const next = SECTIONS[SECTIONS.indexOf(data.section) + 1] ?? data.section
      reset({
        level: data.level,
        shift: data.shift,
        grade: data.grade,
        section: next,
        capacity: data.capacity,
        advisorId: null,
        baseRoomId: null,
      })
    } else if (isOpen && mode === 'create') {
      const defaultLevel = (allowedLevels[0] as ClassroomFormValues['level'] | undefined) || 'SECUNDARIA'
      reset({
        level: defaultLevel,
        shift: (allowedShifts[0] as ClassroomFormValues['shift'] | undefined) || 'MANANA',
        grade: 'PRIMERO',
        section: 'A',
        capacity: 35,
        advisorId: null,
        baseRoomId: null,
      })
    }
  }, [isOpen, data, mode, reset, allowedLevels, allowedShifts])

  // Ajustar grado automáticamente al cambiar nivel en modo Creación
  useEffect(() => {
    if (mode === 'create' && currentLevel) {
      setValue('grade', 'PRIMERO', { shouldValidate: true })
    }
  }, [currentLevel, mode, setValue])

  // 4. Mutaciones
  // Guardar: «✓ Guardado» en el botón y el drawer se cierra solo.
  const { saved, done } = useSaveAndClose(isOpen, onClose)
  const saveMutation = useMutation({
    mutationFn: (payload: ClassroomPayload) => {
      if (mode === 'create' || mode === 'parallel') return ClassroomsService.create(payload)
      return ClassroomsService.update(data!.id, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classrooms'] })
      done()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ClassroomsService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classrooms'] })
      onClose()
    },
  })

  const handleFormSubmit = (formData: ClassroomFormValues) => {
    if (!activeYearId) return
    if (isFixedBaseMode && !formData.baseRoomId) {
      return
    }

    const payload: ClassroomPayload = {
      ...formData,
      academicYearId: activeYearId,
      advisorId: formData.advisorId === '' ? null : formData.advisorId,
      baseRoomId: isFixedBaseMode && formData.baseRoomId ? formData.baseRoomId : null,
    }
    saveMutation.mutate(payload)
  }

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'el curso', save: formSaver(handleSubmit, handleFormSubmit) })

  const isSubmitting = saveMutation.isPending || deleteMutation.isPending

  // 5. Accesibilidad: Focus Trapping y Teclado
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
    
    // Enfocar primer elemento interactivo
    setTimeout(() => {
      const firstInput = drawerRef.current?.querySelector('button:not([disabled])') as HTMLElement
      firstInput?.focus()
    }, 100)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus()
    }
  }, [isOpen, onClose, isSubmitting])

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'create' ? 'Nueva Aula' : mode === 'parallel' ? 'Nuevo Paralelo' : mode === 'edit' ? 'Editar Aula' : 'Eliminar Aula'}
      kicker="Estructura Académica"
      icon={mode === 'delete' ? '!' : currentSection || 'A'}
      headerVariant={mode === 'delete' ? 'danger' : 'default'}
      isSubmitting={isSubmitting}
      maxWidth="max-w-[460px]"
    >
      {/* Contenido / Cuerpo con Scroll */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
              {mode === 'delete' ? (
                <div className="flex flex-col gap-4">
                  <div className="border border-red-200 bg-red-50 p-6 flex flex-col items-center text-center gap-3 shadow-sm">
                    <AlertTriangle className="w-12 h-12 text-red-600" />
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-tight text-red-600">
                        ADVERTENCIA DE SISTEMA
                      </h3>
                      <p className="text-xs font-bold text-red-900 mt-2 uppercase tracking-widest border border-red-200 bg-white px-3 py-1 inline-block">
                        {GRADE_DISPLAY_MAP[data?.grade || ''] || data?.grade} "{data?.section}" - {data?.level}
                      </p>
                    </div>
                    <p className="text-micro text-red-700/80 uppercase tracking-widest leading-relaxed mt-2">
                      Al proceder se desactivará este curso. No podrás eliminar este curso de la gestión si ya cuenta con estudiantes matriculados o calificaciones oficiales.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <Button variant="secondary" size="lg"
                      onClick={onClose}
                      disabled={isSubmitting}
                    >
                      Cancelar
                    </Button>
                    <Button variant="danger" size="lg"
                      onClick={() => data?.id && deleteMutation.mutate(data.id)}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <Spinner size="sm" label="" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}{' '}
                      Eliminar Curso
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-5">
                  {/* Inputs ocultos para compatibilidad con React Hook Form */}
                  <input type="hidden" {...register('level')} />
                  <input type="hidden" {...register('shift')} />
                  <input type="hidden" {...register('grade')} />
                  <input type="hidden" {...register('section')} />
                  <input type="hidden" {...register('advisorId')} />
                  <input type="hidden" {...register('baseRoomId')} />

                  {allowedLevels.length === 0 && mode === 'create' && (
                    <div className="bg-yellow-50 border border-yellow-200 p-3 text-micro uppercase font-bold text-yellow-700 tracking-widest leading-relaxed">
                      ⚠️ No se han configurado los niveles o turnos en el módulo de Institución.
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-micro font-black text-uecg-gray uppercase tracking-widest">
                        Nivel Educativo
                      </span>
                      <SwissFormSelect
                        aria-label="Nivel educativo"
                        value={currentLevel || ''}
                        onChange={(e) => setValue('level', e.target.value as ClassroomFormValues['level'], { shouldValidate: true })}
                        options={allowedLevels.map((l) => ({ value: l, label: LEVEL_LABELS[l] || l }))}
                        placeholder="Seleccione..."
                        disabled={isSubmitting || allowedLevels.length === 0}
                        aria-invalid={!!errors.level}
                      />
                      {errors.level && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest mt-1">
                          {errors.level.message}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-micro font-black text-uecg-gray uppercase tracking-widest">
                        Turno RUE
                      </span>
                      <SwissFormSelect
                        aria-label="Turno"
                        value={currentShift || ''}
                        onChange={(e) => setValue('shift', e.target.value as ClassroomFormValues['shift'], { shouldValidate: true })}
                        options={allowedShifts.map((s) => ({ value: s, label: SHIFT_LABELS[s] || s }))}
                        placeholder="Seleccione..."
                        disabled={isSubmitting || allowedShifts.length === 0}
                        aria-invalid={!!errors.shift}
                      />
                      {errors.shift && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest mt-1">
                          {errors.shift.message}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-4 border-t border-uecg-line pt-4">
                    <div className="col-span-8 flex flex-col gap-1">
                      <span className="text-micro font-black text-uecg-gray uppercase tracking-widest">
                        Grado Oficial
                      </span>
                      <SwissFormSelect
                        aria-label="Grado"
                        value={currentGrade || ''}
                        onChange={(e) => setValue('grade', e.target.value, { shouldValidate: true })}
                        options={availableGrades.map((g) => ({
                          value: g.value,
                          // El nivel elegido arriba (antes decía «Secundaria» siempre, también en Primaria).
                          label: `${g.shortLabel} de ${LEVEL_NAMES[currentLevel] ?? 'Secundaria'} (${GRADE_DISPLAY_MAP[g.value]})`,
                        }))}
                        placeholder="Seleccione..."
                        disabled={isSubmitting}
                        aria-invalid={!!errors.grade}
                      />
                      {errors.grade && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest mt-1">
                          {errors.grade.message}
                        </span>
                      )}
                    </div>
                    <div className="col-span-4 flex flex-col gap-1">
                      <span className="text-micro font-black text-uecg-gray uppercase tracking-widest">
                        Paralelo
                      </span>
                      <SwissFormSelect
                        aria-label="Paralelo"
                        value={currentSection || ''}
                        onChange={(e) => setValue('section', e.target.value, { shouldValidate: true })}
                        options={SECTIONS.map((s) => ({ value: s, label: `"${s}"` }))}
                        placeholder="Paralelo"
                        disabled={isSubmitting}
                        aria-invalid={!!errors.section}
                      />
                      {errors.section && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest mt-1">
                          {errors.section.message}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 border-t border-uecg-line pt-4">
                    <span className="text-micro font-black text-uecg-gray uppercase tracking-widest flex items-center justify-between">
                      Capacidad Máxima del Curso
                      <span className="font-bold lowercase text-uecg-gray">Cupos sugeridos: 35</span>
                    </span>
                    <input
                      type="number"
                      {...register('capacity', { valueAsNumber: true })}
                      disabled={isSubmitting}
                      min={10}
                      max={50}
                      className="uecg-field w-full font-black tracking-widest"
          aria-invalid={!!errors.capacity}
                    />
                    {errors.capacity && (
                      <span className="text-micro font-bold text-red-500 uppercase tracking-widest mt-1">
                        {errors.capacity.message}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1 border-t border-uecg-line pt-4">
                    <span className="text-micro font-black text-uecg-gray uppercase tracking-widest flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-uecg-gray" /> Docente Tutor (Asesor)
                    </span>
                    <SwissFormSelect
                      aria-label="Docente tutor"
                      value={currentAdvisor || ''}
                      onChange={(e) => setValue('advisorId', e.target.value === '' ? null : e.target.value, { shouldValidate: true })}
                      options={[
                        { value: '', label: '-- Sin Tutor --' },
                        ...teachers.map((t: User) => ({ value: t.id, label: t.fullName })),
                      ]}
                      placeholder="Seleccione Tutor"
                      disabled={isSubmitting}
                    />
                  </div>

                  {isFixedBaseMode && (
                    <div className="flex flex-col gap-1 border-t border-uecg-line pt-4">
                      <span className="text-micro font-black text-uecg-gray uppercase tracking-widest flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-uecg-gray" /> Aula Física Asignada (Base)
                      </span>
                      <SwissFormSelect
                        aria-label="Aula base"
                        value={currentBaseRoom || ''}
                        onChange={(e) => setValue('baseRoomId', e.target.value === '' ? null : e.target.value, { shouldValidate: true })}
                        options={[
                          { value: '', label: '-- Seleccione Aula Física --' },
                          ...activeSpaces.map((s) => ({ value: s.id, label: s.name })),
                        ]}
                        placeholder="Seleccione Aula Base"
                        disabled={isSubmitting || activeSpaces.length === 0}
                        aria-invalid={isFixedBaseMode && !currentBaseRoom}
                      />
                      {isFixedBaseMode && !currentBaseRoom && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest mt-1">
                          El modo de horario del colegio exige asignar un aula física.
                        </span>
                      )}
                    </div>
                  )}

                  {/* Acciones del Formulario */}
                  <DrawerActions className="flex gap-4">
                    <Button variant="secondary" size="lg"
                      onClick={onClose}
                      disabled={isSubmitting} className="flex-1"
                    >
                      Cancelar
                    </Button>
                    <Button variant="primary" size="lg"
                      type="submit"
                      loading={isSubmitting}
                      loadingText="Guardando…"
                      saved={saved}
                      leftIcon={<Layers className="w-3.5 h-3.5" />}
                      disabled={isFixedBaseMode && !currentBaseRoom}
                      disabledReason="Elige el aula fija del curso"
                      className="flex-1"
                    >
                      {mode === 'edit' ? 'Guardar Cambios' : 'Registrar Curso'}
                    </Button>
                  </DrawerActions>
                </form>
              )}
            </div>
    </DrawerShell>
  )
}
export default ClassroomDrawer

