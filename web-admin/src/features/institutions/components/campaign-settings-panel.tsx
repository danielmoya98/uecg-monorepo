import { useEffect } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { CheckSquare, FileText, Save, Square } from 'lucide-react';
import { Button, SwissInput, SwissSwitch } from '@/shared/ui';
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes';
import { formSaver } from '@/shared/lib/unsaved-changes';
import { campaignSettingsSchema } from '../schemas/institutions.schema';
import type { CampaignSettingsPayload } from '../types/institutions.types';

// El interruptor se guarda solo al tocarlo; el formulario lleva el resto.
const formSchema = campaignSettingsSchema.omit({ enableDigitalRudeUpdates: true });
type FormValues = z.infer<typeof formSchema>;

const CHANNELS = [
  { id: 'PUSH_APP', label: 'App móvil', hint: 'El aviso llega solo al celular del tutor.' },
  {
    id: 'WHATSAPP',
    label: 'WhatsApp manual',
    hint: 'La plataforma prepara el mensaje con el enlace; Dirección o Secretaría decide si lo envía desde su WhatsApp.',
  },
];

interface CampaignSettingsPanelProps {
  initialData: CampaignSettingsPayload | null;
  isSubmitting: boolean;
  /** Recién guardado: el botón muestra «✓ Guardado» (1,5 s). */
  saved?: boolean;
  /** Resuelve `true` si quedó guardado (lo usa el aviso de cambios sin guardar). */
  onSubmit: (data: Partial<CampaignSettingsPayload>) => void | Promise<boolean>;
  /** Guarda un interruptor al tocarlo, con «Deshacer». */
  onSwitch: (patch: Partial<CampaignSettingsPayload>, message: string) => void;
}

export default function CampaignSettingsPanel({ initialData, isSubmitting, saved = false, onSubmit, onSwitch }: CampaignSettingsPanelProps) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    mode: 'onTouched',
    resolver: zodResolver(formSchema) as Resolver<FormValues>,
    defaultValues: { maxRudeUpdatesPerYear: 2, activeNotificationChannels: [] },
  });

  // Solo sus propios campos: tocar el interruptor no borra lo escrito y sin guardar.
  const max = initialData?.maxRudeUpdatesPerYear;
  const channelsKey = initialData?.activeNotificationChannels.join(',');
  useEffect(() => {
    if (max === undefined || channelsKey === undefined) return;
    reset({ maxRudeUpdatesPerYear: max, activeNotificationChannels: channelsKey ? channelsKey.split(',') : [] });
  }, [max, channelsKey, reset]);

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'los ajustes de las fichas RUDE', save: formSaver(handleSubmit, onSubmit) });

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
        <FileText className="w-4 h-4" aria-hidden="true" /> Actualización de fichas RUDE por los tutores
      </h2>

      <SwissSwitch
        label="Los tutores pueden actualizar la ficha desde su celular"
        description="Apagado, los enlaces ya enviados dejan de funcionar y no se pueden enviar nuevos. Se guarda al tocarlo."
        checked={initialData?.enableDigitalRudeUpdates ?? false}
        saving={isSubmitting}
        disabled={!initialData}
        onChange={(on) =>
          onSwitch({ enableDigitalRudeUpdates: on }, `Actualización de fichas por los tutores: ${on ? 'encendida' : 'apagada'}`)
        }
      />

      <form onSubmit={handleSubmit((data) => void onSubmit(data))} className="mt-6 border-t border-uecg-line pt-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4">
            <SwissInput
              id="maxRudeUpdatesPerYear"
              type="number"
              min={1}
              max={5}
              label="Envíos por estudiante al año"
              rightElement={<span className="text-caption text-uecg-gray">envíos</span>}
              className="!pr-20 tabular-nums"
              disabled={isSubmitting}
              error={errors.maxRudeUpdatesPerYear?.message}
              {...register('maxRudeUpdatesPerYear')}
            />
            <p className="mt-1.5 text-caption text-uecg-gray">De 1 a 5. Después, los cambios se entregan en papel.</p>
          </div>

          <fieldset className="md:col-span-8">
            <legend className="label-swiss">Por dónde se avisa al tutor</legend>
            <Controller
              control={control}
              name="activeNotificationChannels"
              render={({ field }) => (
                <div className="divide-y divide-uecg-line border border-uecg-line">
                  {CHANNELS.map((c) => {
                    const on = field.value.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        disabled={isSubmitting}
                        onBlur={field.onBlur}
                        onClick={() =>
                          // Orden fijo: quitar y volver a poner un canal no cuenta como cambio.
                          field.onChange(CHANNELS.map((x) => x.id).filter((id) => (id === c.id ? !on : field.value.includes(id))))
                        }
                        className="flex w-full items-start gap-3 p-3 text-left transition-colors cursor-pointer hover:bg-uecg-surface disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {on ? (
                          <CheckSquare className="mt-0.5 w-4 h-4 shrink-0 text-uecg-blue" aria-hidden="true" />
                        ) : (
                          <Square className="mt-0.5 w-4 h-4 shrink-0 text-uecg-gray" aria-hidden="true" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-xs font-black text-uecg-text">{c.label}</span>
                          <span className="mt-0.5 block text-caption leading-relaxed text-uecg-gray">{c.hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </fieldset>
        </div>

        <div className="mt-6 flex justify-end">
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
