import { useEffect } from 'react'
import { Save } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  subjectSchema,
  STANDARD_SUBJECT_AREAS,
} from '../schemas/subject.schema'
import type { SubjectFormValues } from '../schemas/subject.schema'
import type { Subject } from '../types/subjects.types'
import { Button, DrawerActions, SwissFormSelect } from '@/shared/ui'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { formSaver } from '@/shared/lib/unsaved-changes'

const LEVEL_LABELS: Record<string, string> = {
  INICIAL: 'Inicial',
  PRIMARIA: 'Primaria',
  SECUNDARIA: 'Secundaria',
}

interface SubjectFormProps {
  mode: 'create' | 'edit' | 'duplicate'
  initialData?: Subject | null
  allowedLevels: string[]
  isSubmitting: boolean
  /** Recién guardado: el botón muestra «✓ Guardado» antes de cerrar. */
  saved?: boolean
  onSubmit: (data: SubjectFormValues) => void
  isOpen: boolean
}

export default function SubjectForm({
  mode,
  initialData,
  allowedLevels,
  isSubmitting,
  saved = false,
  onSubmit,
  isOpen,
}: SubjectFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isDirty },
  } = useForm<SubjectFormValues>({
    mode: 'onTouched',
    resolver: zodResolver(subjectSchema),
  })

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'la materia', save: formSaver(handleSubmit, onSubmit) })
  const watchedIsActive = useWatch({ control, name: 'isActive' })
  const watchedLevel = useWatch({ control, name: 'level' })

  const currentLevel = watchedLevel
  const currentIsActive = watchedIsActive

  // Hidratación reactiva del formulario al abrir
  useEffect(() => {
    if (isOpen) {
      if ((mode === 'edit' || mode === 'duplicate') && initialData) {
        const duplicate = mode === 'duplicate'
        reset({
          // Al duplicar: mismo nivel y área, nombre marcado como copia y sigla vacía (debe ser única).
          name: duplicate ? `${initialData.name} (copia)` : initialData.name,
          code: duplicate ? '' : initialData.code || '',
          level: initialData.level,
          area: (STANDARD_SUBJECT_AREAS as readonly string[]).includes(initialData.area ?? '')
            ? (initialData.area as (typeof STANDARD_SUBJECT_AREAS)[number])
            : '',
          isActive: initialData.isActive !== undefined ? initialData.isActive : true,
        })
      } else if (mode === 'create') {
        const defaultLevel =
          (allowedLevels[0] as 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA') ||
          'SECUNDARIA'
        reset({
          name: '',
          code: '',
          level: defaultLevel,
          area: '',
          isActive: true,
        })
      }
    }
  }, [isOpen, mode, initialData, reset, allowedLevels])

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {/* Input oculto para registro con RHF */}
      <input type="hidden" {...register('level')} />

      {allowedLevels.length === 0 && mode === 'create' && (
        <div className="bg-yellow-50 border border-yellow-200 p-4 text-micro uppercase font-bold text-yellow-700 tracking-widest leading-relaxed">
          ⚠️ No se han configurado los niveles en el módulo de Institución. Vaya a &quot;Configuración RUE&quot; antes
          de crear materias.
        </div>
      )}

      {/* Nombre oficial */}
      <div>
        <label htmlFor="subject-name-input" className="label-swiss !text-micro !mb-1.5 block">
          Nombre Oficial de la Asignatura
        </label>
        <input
          id="subject-name-input"
          type="text"
          {...register('name')}
          placeholder="Ej. Matemáticas"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'name-error' : undefined}
          className="uecg-field w-full uppercase font-bold tracking-widest"
          disabled={isSubmitting}
          required
        />
        {errors.name && (
          <p
            id="name-error"
            className="text-micro text-red-500 mt-1.5 font-bold uppercase tracking-widest"
          >
            {errors.name.message}
          </p>
        )}
      </div>

      {/* Código o Sigla */}
      <div>
        <label htmlFor="subject-code-input" className="label-swiss !text-micro !mb-1.5 block">
          Sigla / Código Oficial (Opcional)
        </label>
        <input
          id="subject-code-input"
          type="text"
          {...register('code')}
          placeholder="Ej. MAT, FIS, LENG"
          maxLength={15}
          className="uecg-field w-full uppercase font-bold tracking-widest"
          disabled={isSubmitting}
        />
        <p className="text-micro text-uecg-gray mt-1 uppercase font-bold tracking-wider">
          Utilizado en vistas condensadas de horarios y boletines.
        </p>
      </div>

      {/* Nivel Educativo */}
      <div>
        <label htmlFor="subject-level-select" className="label-swiss !text-micro !mb-1.5 block">
          Nivel Educativo (Donde se dicta)
        </label>
        <SwissFormSelect
          value={currentLevel || ''}
          onChange={({ target: { value: v } }) => setValue('level', v as SubjectFormValues['level'], { shouldValidate: true })}
          options={allowedLevels.map((lvl) => ({
            value: lvl,
            label: LEVEL_LABELS[lvl] || lvl,
          }))}
          placeholder="Seleccione Nivel"
          disabled={isSubmitting || allowedLevels.length === 0}
          aria-invalid={!!errors.level}
        />
        {errors.level && (
          <p className="text-micro text-red-500 mt-1.5 font-bold uppercase tracking-widest">
            {errors.level.message}
          </p>
        )}
      </div>

      {/* Campo de Saberes y Conocimientos (4 oficiales) */}
      <div>
        <label htmlFor="subject-area-select" className="label-swiss !text-micro !mb-1.5 block">
          Campo de Saberes y Conocimientos
        </label>
        <SwissFormSelect
          id="subject-area-select"
          {...register('area')}
          className="uecg-field w-full uppercase font-bold tracking-widest"
          disabled={isSubmitting}
        >
          <option value="">Sin campo asignado</option>
          {STANDARD_SUBJECT_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </SwissFormSelect>
        {errors.area && (
          <p className="text-micro font-bold text-red-600 mt-1">{errors.area.message}</p>
        )}
      </div>

      {/* Estado Activo en Edición */}
      {mode === 'edit' && (
        <div className="p-3 border border-uecg-line bg-gray-50/70 flex items-center justify-between">
          <div>
            <p className="text-micro font-black uppercase tracking-widest text-uecg-dark">
              Estado de la Materia
            </p>
            <p className="text-micro font-bold text-uecg-gray uppercase tracking-wider mt-0.5">
              {currentIsActive
                ? 'Activa (disponible para asignaciones)'
                : 'Inactiva (oculta en nuevos cursos)'}
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={currentIsActive ?? true}
              onChange={(e) =>
                setValue('isActive', e.target.checked, { shouldValidate: true })
              }
              className="sr-only peer"
              disabled={isSubmitting}
            />
            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-uecg-blue"></div>
          </label>
        </div>
      )}

      {/* Botón de Guardado */}
      <DrawerActions>
        <Button variant="primary" size="lg"
          type="submit"
          loading={isSubmitting}
          loadingText="Guardando…"
          saved={saved}
          leftIcon={<Save className="w-4 h-4" />}
          disabled={allowedLevels.length === 0}
          disabledReason="No hay niveles habilitados en la institución"
          className="w-full"
        >
          {mode === 'edit' ? 'Actualizar Materia' : 'Guardar Materia'}
        </Button>
      </DrawerActions>
    </form>
  )
}
