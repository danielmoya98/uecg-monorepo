import { BellRing } from 'lucide-react';
import { SwissFormSelect, SwissSwitch } from '@/shared/ui';
import { useDailyDigest } from '../hooks/use-daily-digest';

/** De 11:00 a 20:30, cada media hora (lo que acepta la API). */
const HOURS = Array.from({ length: 20 }, (_, i) => {
  const time = `${11 + Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`;
  return { value: time, label: time };
});

/** Aviso al celular de Dirección al terminar el día. Todo se guarda al tocarlo, con «Deshacer». */
export function DailyDigestPanel() {
  const { settings, isLoading, isSubmitting, saveSwitch } = useDailyDigest();

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
        <BellRing className="w-4 h-4" aria-hidden="true" /> Resumen diario
      </h2>
      <SwissSwitch
        label="Aviso de fin de día para Dirección"
        description="Un solo aviso al celular y al panel, los días con clases: asistencia, docentes que no pasaron lista y citaciones."
        checked={settings?.enabled ?? false}
        saving={isSubmitting}
        disabled={!settings}
        onChange={(on) => saveSwitch({ enabled: on }, `Resumen diario: ${on ? 'encendido' : 'apagado'}`)}
      />
      {!settings && !isLoading && (
        <p className="mt-4 text-caption text-uecg-danger">No se pudo cargar el resumen diario. Vuelve a abrir la página.</p>
      )}
      {settings?.enabled && (
        <div className="mt-4 grid grid-cols-1 gap-6 border-t border-uecg-line pt-4 md:grid-cols-3">
          <div>
            <label htmlFor="digest-time" className="label-swiss block">
              Hora del aviso
            </label>
            <SwissFormSelect
              id="digest-time"
              options={HOURS}
              searchable={false}
              value={settings.time}
              disabled={isSubmitting}
              onChange={(e) => saveSwitch({ time: e.target.value }, `Resumen diario: ${e.target.value}`)}
            />
            <p className="mt-2 text-caption leading-relaxed text-uecg-gray">Elige una hora después de la última clase.</p>
          </div>
          <div className="md:col-span-2">
            <p className="label-swiss">Así se vería ahora</p>
            <div className="border border-uecg-line bg-uecg-surface p-3">
              {settings.preview ? (
                <>
                  <p className="text-xs font-black text-uecg-text">{settings.preview.title}</p>
                  <p className="mt-1 text-caption leading-relaxed text-uecg-text">{settings.preview.message}</p>
                </>
              ) : (
                <p className="text-caption text-uecg-gray">Hoy no se envía: {settings.noClasses}.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
