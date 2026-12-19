import { useEffect } from 'react';
import { useForm, type Resolver, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck, Save, Smartphone, MessageCircle, Power } from 'lucide-react';
import {
  campaignSettingsSchema,
  type CampaignSettingsFormValues,
} from '../schemas/institutions.schema';
import type { CampaignSettingsPayload } from '../types/institutions.types';
import { Button } from '@/shared/ui'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { formSaver } from '@/shared/lib/unsaved-changes'

interface CampaignSettingsPanelProps {
  initialData: CampaignSettingsPayload | null;
  isSubmitting: boolean;
  /** Recién guardado: el botón muestra «✓ Guardado» (1,5 s). */
  saved?: boolean;
  /** Resuelve `true` si quedó guardado (lo usa el aviso de cambios sin guardar). */
  onSubmit: (data: CampaignSettingsPayload) => void | Promise<boolean>;
}

export default function CampaignSettingsPanel({
  initialData,
  isSubmitting,
  saved = false,
  onSubmit,
}: CampaignSettingsPanelProps) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isDirty },
  } = useForm<CampaignSettingsFormValues>({
    mode: 'onTouched',
    resolver: zodResolver(campaignSettingsSchema) as Resolver<CampaignSettingsFormValues>,
    defaultValues: {
      enableDigitalRudeUpdates: false,
      maxRudeUpdatesPerYear: 2,
      activeNotificationChannels: [],
    },
  });
  const watchedActiveNotificationChannels = useWatch({ control, name: 'activeNotificationChannels' })
  const watchedEnableDigitalRudeUpdates = useWatch({ control, name: 'enableDigitalRudeUpdates' })

  useEffect(() => {
    if (initialData) {
      reset(initialData);
    }
  }, [initialData, reset]);

  const enabled = watchedEnableDigitalRudeUpdates;
  const channels = watchedActiveNotificationChannels || [];

  const toggleChannel = (channel: string) => {
    if (isSubmitting) return;
    const newChannels = channels.includes(channel)
      ? channels.filter((c) => c !== channel)
      : [...channels, channel];
    setValue('activeNotificationChannels', newChannels, { shouldValidate: true, shouldDirty: true });
  };

  const handleFormSubmit = (data: CampaignSettingsFormValues) => {
    return onSubmit(data);
  };

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'las políticas de campaña RUDE', save: formSaver(handleSubmit, handleFormSubmit) });

  return (
    <section className="bg-white border border-uecg-line shadow-sm">
      <div className="bg-uecg-dark text-white p-5 flex items-center gap-3 border-b-4 border-uecg-blue">
        <ShieldCheck className="w-5 h-5 text-uecg-blue" />
        <h2 className="text-caption font-black uppercase tracking-widest">
          Motor de Actualización RUDE (App Familias)
        </h2>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="p-6 md:p-8 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row gap-6 pb-8 border-b border-uecg-line">
          <div className="flex-1">
            <h3 className="text-caption font-black uppercase text-uecg-dark mb-1">
              Estado de la Campaña Digital
            </h3>
            <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest leading-relaxed">
              Abre o cierra la "bóveda" de actualizaciones.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setValue('enableDigitalRudeUpdates', !enabled, { shouldDirty: true })}
            className={`w-full md:w-64 h-20 flex items-center justify-center gap-3 shrink-0 transition-colors border shadow-inner outline-none cursor-pointer disabled:opacity-50 ${
              enabled
                ? 'bg-green-500 border-green-600 text-white'
                : 'bg-gray-100 border-gray-300 text-gray-500 hover:bg-gray-200'
            }`}
          >
            <Power className={`w-8 h-8 ${enabled ? 'text-white' : 'text-gray-400'}`} strokeWidth={3} />
            <span className="text-sm font-black uppercase tracking-widest">
              {enabled ? 'EN LÍNEA (ACTIVO)' : 'SISTEMA APAGADO'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="flex flex-col gap-4">
            <label htmlFor="maxRudeUpdatesPerYear" className="text-caption font-black uppercase text-uecg-dark border-b border-uecg-line pb-2 mb-2 block">
              Límite Anual por Estudiante
            </label>
            <div className="flex items-center gap-3 p-4 bg-gray-50 border border-uecg-line shadow-inner">
              <input
                id="maxRudeUpdatesPerYear"
                type="number"
                min="1"
                max="5"
                {...register('maxRudeUpdatesPerYear')}
                disabled={isSubmitting}
                aria-invalid={!!errors.maxRudeUpdatesPerYear}
                className="uecg-field w-20 text-center font-black disabled:opacity-50"
              />
              <span className="text-micro font-black text-uecg-gray uppercase tracking-widest">
                Envíos Máximos
              </span>
            </div>
            {errors.maxRudeUpdatesPerYear && (
              <p className="text-micro text-red-500 font-bold uppercase mt-1">
                {errors.maxRudeUpdatesPerYear.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <span className="text-caption font-black uppercase text-uecg-dark border-b border-uecg-line pb-2 mb-2 block">
              Canales de Difusión Permitidos
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => toggleChannel('PUSH_APP')}
                className={`border p-4 flex flex-col items-center justify-center gap-2 transition-colors outline-none cursor-pointer disabled:opacity-50 ${
                  channels.includes('PUSH_APP')
                    ? 'border-uecg-blue bg-blue-50 text-uecg-blue shadow-sm'
                    : 'border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300'
                }`}
              >
                <Smartphone className="w-5 h-5" />
                <span className="text-micro font-black uppercase tracking-widest text-center">
                  App Móvil
                </span>
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => toggleChannel('WHATSAPP')}
                className={`border p-4 flex flex-col items-center justify-center gap-2 transition-colors outline-none cursor-pointer disabled:opacity-50 ${
                  channels.includes('WHATSAPP')
                    ? 'border-green-500 bg-green-50 text-green-700 shadow-sm'
                    : 'border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300'
                }`}
              >
                <MessageCircle className="w-5 h-5" />
                <span className="text-micro font-black uppercase tracking-widest text-center">
                  WhatsApp (manual)
                </span>
              </button>
            </div>
            <p className="text-caption text-uecg-gray leading-relaxed">
              WhatsApp no envía nada solo: la plataforma prepara el mensaje con el enlace y quien lanza la
              campaña (Dirección o Secretaría) decide si lo envía desde su WhatsApp.
            </p>
            {errors.activeNotificationChannels && (
              <p className="text-micro text-red-500 font-bold uppercase mt-1">
                {errors.activeNotificationChannels.message}
              </p>
            )}
          </div>
        </div>

        <div className="pt-8 border-t border-uecg-line flex justify-end">
          <Button variant="dark" size="lg"
            type="submit"
            loading={isSubmitting}
            loadingText="Guardando…"
            saved={saved}
            leftIcon={<Save className="w-4 h-4" />}
            className="w-full md:w-auto"
          >
            Guardar Políticas de Campaña
          </Button>
        </div>
      </form>
    </section>
  );
}
