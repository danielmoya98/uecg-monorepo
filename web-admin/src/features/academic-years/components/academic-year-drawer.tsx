import { useEffect, useState } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { DrawerShell, DrawerActions } from '@/shared/ui/drawer-shell'
import { academicYearFormSchema, type AcademicYearFormValues } from '../schemas/academic-years.schema'
import { GRADING_MODE_LABEL, type AcademicYearData, type AcademicYearPayload } from '../types/academic-years.types'
import { Spinner, Button, DateField, TypeToConfirmInput, matchesConfirmText, SwissFormSelect } from '@/shared/ui'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { formSaver } from '@/shared/lib/unsaved-changes'

export type DrawerMode = 'create' | 'edit' | 'delete'

interface AcademicYearDrawerProps {
  isOpen: boolean
  onClose: () => void
  mode: DrawerMode
  data?: AcademicYearData | null
  suggestedYear?: number
  onSubmit: (payload: AcademicYearPayload) => void
  onDelete: (id: string) => void
  isSubmitting: boolean
  /** Recién guardado: el botón muestra «✓ Guardado» antes de cerrar. */
  saved?: boolean
}

export default function AcademicYearDrawer({
  isOpen,
  onClose,
  mode,
  data,
  suggestedYear,
  onSubmit,
  onDelete,
  isSubmitting,
  saved = false,
}: AcademicYearDrawerProps) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<AcademicYearFormValues>({
    mode: 'onTouched',
    resolver: zodResolver(academicYearFormSchema),
    defaultValues: { status: 'PLANNING', gradingMode: 'DIRECT_SHEET' },
  })
  const watchedStatus = useWatch({ control, name: 'status' })

  const currentStatus = watchedStatus
  const isCreating = mode === 'create'
  // Eliminar una gestión es crítico: hay que escribir el año para habilitar el botón.
  const [typedYear, setTypedYear] = useState('')
  const [lastOpenKey, setLastOpenKey] = useState('')
  const openKey = `${isOpen}-${mode}-${data?.id ?? ''}`
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey)
    setTypedYear('')
  }
  const deleteYearOk = !!data && matchesConfirmText(typedYear, String(data.year))

  // Sincronizar formulario al cambiar datos o modo
  useEffect(() => {
    if (isOpen && data && (mode === 'edit' || mode === 'delete')) {
      reset({
        year: data.year,
        name: data.name,
        startDate: data.startDate.substring(0, 10),
        endDate: data.endDate.substring(0, 10),
        status: data.status,
        gradingMode: data.gradingMode ?? 'DIRECT_SHEET',
      })
    } else if (isOpen && mode === 'create') {
      const currentYearValue = suggestedYear || new Date().getFullYear()
      reset({
        year: currentYearValue,
        name: `Gestión Académica ${currentYearValue}`,
        startDate: '',
        endDate: '',
        status: 'PLANNING',
        gradingMode: 'DIRECT_SHEET',
      })
    }
  }, [isOpen, data, mode, suggestedYear, reset])

  const handleFormSubmit = (formData: AcademicYearFormValues) => {
    const { gradingMode, ...rest } = formData
    const payload: AcademicYearPayload = {
      ...rest,
      startDate: new Date(formData.startDate).toISOString(),
      endDate: new Date(formData.endDate).toISOString(),
      // El modo solo viaja al crear; después es inmutable.
      ...(isCreating ? { gradingMode } : {}),
    }
    onSubmit(payload)
  }

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'la gestión', save: formSaver(handleSubmit, handleFormSubmit) })

  const titles = { create: 'Nueva Gestión', edit: 'Editar Gestión', delete: 'Eliminar Gestión' }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={titles[mode]}
      kicker="Calendario Escolar"
      icon={mode === 'delete' ? '!' : (data?.year ? String(data.year).slice(-2) : '+')}
      headerVariant={mode === 'delete' ? 'danger' : 'default'}
      isSubmitting={isSubmitting}
      maxWidth="max-w-[420px]"
    >
      {/* Contenido */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
              {mode === 'delete' ? (
                <div className="flex flex-col gap-4">
                  <div className="border border-red-200 bg-red-50 p-5 flex flex-col items-center text-center gap-3">
                    <AlertTriangle className="w-10 h-10 text-red-600" />
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-tight text-red-600">
                        ¿ELIMINAR GESTIÓN?
                      </h3>
                      <p className="text-xs font-bold text-uecg-text mt-1.5 uppercase tracking-widest">
                        {data?.name}
                      </p>
                    </div>
                    <p className="text-micro text-red-700/80 uppercase tracking-widest mt-2">
                      Esta acción es irreversible.
                    </p>
                  </div>
                  {data && (
                    <TypeToConfirmInput
                      expected={String(data.year)}
                      value={typedYear}
                      onChange={setTypedYear}
                      onEnter={() => deleteYearOk && !isSubmitting && onDelete(data.id)}
                      autoFocus
                    />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    <Button variant="secondary"
                      onClick={onClose}
                      disabled={isSubmitting}
                    >
                      Cancelar
                    </Button>
                    <Button variant="danger"
                      onClick={() => data?.id && onDelete(data.id)}
                      disabled={isSubmitting || !deleteYearOk}
                    >
                      {isSubmitting ? (
                        <Spinner size="sm" label="" />
                      ) : (
                        <>Eliminar gestión</>
                      )}
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="col-span-1 flex flex-col gap-1.5">
                      <label htmlFor="year-field" className="label-swiss !text-micro">
                        Año
                      </label>
                      <input
                        id="year-field"
                        type="number"
                        {...register('year', { valueAsNumber: true })}
                        className="uecg-field w-full font-bold"
                        disabled={isSubmitting}
                        aria-invalid={!!errors.year}
                      />
                      {errors.year && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest">
                          {errors.year.message}
                        </span>
                      )}
                    </div>
                    <div className="col-span-2 flex flex-col gap-1.5">
                      <label htmlFor="name-field" className="label-swiss !text-micro">
                        Nombre Oficial
                      </label>
                      <input
                        id="name-field"
                        type="text"
                        {...register('name')}
                        className="uecg-field w-full uppercase font-bold"
                        disabled={isSubmitting}
                        aria-invalid={!!errors.name}
                      />
                      {errors.name && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest">
                          {errors.name.message}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="startDate-field" className="label-swiss !text-micro">
                        Fecha Inicio
                      </label>
                      <DateField
                        id="startDate-field"
                        {...register('startDate')}
                        className="uppercase font-bold" wrapperClassName="w-full"
                        disabled={isSubmitting}
                        aria-invalid={!!errors.startDate}
                      />
                      {errors.startDate && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest">
                          {errors.startDate.message}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="endDate-field" className="label-swiss !text-micro">
                        Fecha Fin
                      </label>
                      <DateField
                        id="endDate-field"
                        {...register('endDate')}
                        className="uppercase font-bold" wrapperClassName="w-full"
                        disabled={isSubmitting}
                        aria-invalid={!!errors.endDate}
                      />
                      {errors.endDate && (
                        <span className="text-micro font-bold text-red-500 uppercase tracking-widest">
                          {errors.endDate.message}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="status-field" className="label-swiss !text-micro">
                      Estado de la Gestión
                    </label>
                    <SwissFormSelect
                      id="status-field"
                      {...register('status')}
                      className="uecg-field w-full uppercase font-bold cursor-pointer"
                      disabled={isSubmitting}
                    >
                      <option value="PLANNING">En Planificación (Futuro)</option>
                      <option value="ACTIVE">Activa (Gestión Actual)</option>
                      {!isCreating && <option value="CLOSED">Cerrada (Histórico)</option>}
                    </SwissFormSelect>
                  </div>

                  <fieldset className="flex flex-col gap-1.5">
                    <legend className="label-swiss !text-micro mb-1.5">Modo de calificación</legend>
                    {isCreating ? (
                      <div className="grid grid-cols-1 gap-2">
                        {(
                          [
                            ['DIRECT_SHEET', 'El docente registra Ser, Saber, Hacer y Autoevaluación en la planilla trimestral.'],
                            ['PEDAGOGICAL_NOTEBOOK', 'El docente registra actividades y entregas; la planilla se calcula sola.'],
                          ] as const
                        ).map(([value, hint]) => (
                          <label
                            key={value}
                            className="flex gap-3 border border-uecg-line p-3 cursor-pointer has-[:checked]:border-uecg-blue has-[:checked]:bg-blue-50/60"
                          >
                            <input
                              type="radio"
                              value={value}
                              {...register('gradingMode')}
                              disabled={isSubmitting}
                              className="mt-0.5 accent-uecg-blue"
                            />
                            <span className="flex flex-col gap-0.5">
                              <span className="text-xs font-black uppercase tracking-widest text-uecg-text">
                                {GRADING_MODE_LABEL[value]}
                              </span>
                              <span className="text-caption text-uecg-gray">{hint}</span>
                            </span>
                          </label>
                        ))}
                        <p className="text-micro font-bold text-amber-700 uppercase tracking-widest">
                          No se puede cambiar después de crear la gestión.
                        </p>
                      </div>
                    ) : (
                      <p className="uecg-field w-full font-bold uppercase bg-gray-50 text-uecg-gray">
                        {GRADING_MODE_LABEL[data?.gradingMode ?? 'DIRECT_SHEET']} · fijado al crear
                      </p>
                    )}
                    {errors.gradingMode && (
                      <span className="text-micro font-bold text-red-500 uppercase tracking-widest">
                        {errors.gradingMode.message}
                      </span>
                    )}
                  </fieldset>

                  {currentStatus === 'ACTIVE' && (
                    <div className="bg-blue-50 border border-blue-200 p-3 flex gap-3 mt-2">
                      <Info className="w-4 h-4 text-uecg-blue shrink-0 mt-0.5" />
                      <p className="text-micro font-bold text-uecg-blue uppercase tracking-widest leading-relaxed">
                        Al guardar como "ACTIVA", el sistema cerrará automáticamente cualquier otra gestión
                        que esté en curso.
                      </p>
                    </div>
                  )}

                  <DrawerActions>
                    <Button variant="primary" size="lg"
                      type="submit"
                      loading={isSubmitting}
                      loadingText="Guardando…"
                      saved={saved}
                      className="w-full"
                    >
                      Guardar Cambios
                    </Button>
                  </DrawerActions>
                </form>
              )}
            </div>
    </DrawerShell>
  )
}

