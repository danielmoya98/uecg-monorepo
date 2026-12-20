import { useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Clock, Save } from 'lucide-react';
import { Badge, Button, SwissFormSelect, SwissInput, SwissSwitch } from '@/shared/ui';
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes';
import { formSaver } from '@/shared/lib/unsaved-changes';
import { attendanceSettingsSchema } from '../schemas/institutions.schema';
import type { AttendanceSettingsPayload } from '../types/institutions.types';

// Los interruptores se guardan solos al tocarlos; el formulario lleva el resto.
const formSchema = attendanceSettingsSchema
  .pick({ lateToleranceMinutes: true, absentToleranceMinutes: true, notificationFrequency: true })
  .refine((v) => v.absentToleranceMinutes >= v.lateToleranceMinutes, {
    path: ['absentToleranceMinutes'],
    message: 'No puede ser menor que los minutos de atraso',
  });
type FormValues = z.infer<typeof formSchema>;

const NOTICE_OPTIONS = [
  { value: 'ALERTS_ONLY', label: 'Solo alertas importantes' },
  { value: 'ENTRY_EXIT', label: 'Ingreso y salida' },
  { value: 'PER_CLASS', label: 'En cada clase' },
];

interface AttendanceSettingsPanelProps {
  initialData: AttendanceSettingsPayload | null;
  isSubmitting: boolean;
  /** Recién guardado: el botón muestra «✓ Guardado» (1,5 s). */
  saved?: boolean;
  /** Resuelve `true` si quedó guardado (lo usa el aviso de cambios sin guardar). */
  onSubmit: (data: Partial<AttendanceSettingsPayload>) => void | Promise<boolean>;
  /** Guarda un interruptor al tocarlo, con «Deshacer». */
  onSwitch: (patch: Partial<AttendanceSettingsPayload>, message: string) => void;
}

export default function AttendanceSettingsPanel({ initialData, isSubmitting, saved = false, onSubmit, onSwitch }: AttendanceSettingsPanelProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    mode: 'onTouched',
    resolver: zodResolver(formSchema) as Resolver<FormValues>,
    defaultValues: { lateToleranceMinutes: 5, absentToleranceMinutes: 15, notificationFrequency: 'ALERTS_ONLY' },
  });

  // Solo sus propios campos: tocar un interruptor no borra lo escrito y sin guardar.
  const late = initialData?.lateToleranceMinutes;
  const absent = initialData?.absentToleranceMinutes;
  const frequency = initialData?.notificationFrequency;
  useEffect(() => {
    if (late === undefined || absent === undefined || frequency === undefined) return;
    reset({ lateToleranceMinutes: late, absentToleranceMinutes: absent, notificationFrequency: frequency });
  }, [late, absent, frequency, reset]);

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'las reglas de asistencia', save: formSaver(handleSubmit, onSubmit) });

  const minutes = <span className="text-caption text-uecg-gray">min</span>;

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
        <Clock className="w-4 h-4" aria-hidden="true" /> Asistencia
      </h2>

      {/* El reloj biométrico no se ofrece: todavía no existe la conexión con el equipo. */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-black text-uecg-text">Lista en pantalla</p>
            <p className="mt-0.5 text-caption leading-relaxed text-uecg-gray">El docente o la regencia marca a cada estudiante en la app o en el panel.</p>
          </div>
          <Badge tone="success">Siempre activa</Badge>
        </div>
        <SwissSwitch
          className="border-t border-uecg-line pt-4"
          label="Escáner de credenciales (QR)"
          description="Se lee el QR de la credencial al entrar. Se guarda al tocarlo."
          checked={initialData?.enableQrAttendance ?? false}
          saving={isSubmitting}
          disabled={!initialData}
          onChange={(on) => onSwitch({ enableQrAttendance: on }, `Escáner de credenciales: ${on ? 'encendido' : 'apagado'}`)}
        />
      </div>

      <form onSubmit={handleSubmit((data) => void onSubmit(data))} className="mt-6 border-t border-uecg-line pt-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <SwissInput
              id="lateToleranceMinutes"
              type="number"
              min={0}
              max={180}
              label="Es atraso después de"
              rightElement={minutes}
              className="tabular-nums"
              disabled={isSubmitting}
              error={errors.lateToleranceMinutes?.message}
              {...register('lateToleranceMinutes')}
            />
          </div>
          <div>
            <SwissInput
              id="absentToleranceMinutes"
              type="number"
              min={0}
              max={180}
              label="Es falta después de"
              rightElement={minutes}
              className="tabular-nums"
              disabled={isSubmitting}
              error={errors.absentToleranceMinutes?.message}
              {...register('absentToleranceMinutes')}
            />
          </div>
          <div>
            <label htmlFor="notificationFrequency" className="label-swiss block">
              Avisos al celular de los tutores
            </label>
            <SwissFormSelect
              id="notificationFrequency"
              options={NOTICE_OPTIONS}
              placeholder="Cuándo avisar"
              disabled={isSubmitting}
              aria-invalid={!!errors.notificationFrequency}
              {...register('notificationFrequency')}
            />
            {errors.notificationFrequency && (
              <p className="mt-2 text-xs font-bold text-uecg-danger">{errors.notificationFrequency.message}</p>
            )}
          </div>
        </div>

        <p className="mt-6 text-caption leading-relaxed text-uecg-gray">
          El horario de invierno, el descanso pedagógico y las suspensiones se configuran en Gestiones académicas →
          Opciones → «Temporadas y días lectivos».
        </p>

        <div className="mt-4 flex justify-end">
          <Button
            variant="primary"
            type="submit"
            loading={isSubmitting}
            loadingText="Guardando…"
            saved={saved}
            disabled={!isDirty}
            leftIcon={<Save className="w-4 h-4" />}
            className="w-full md:w-auto"
          >
            Guardar cambios
          </Button>
        </div>
      </form>
    </section>
  );
}
