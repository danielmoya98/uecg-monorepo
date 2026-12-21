import { CalendarCheck } from 'lucide-react';
import { SwissFormSelect, SwissSwitch } from '@/shared/ui';
import { useWeeklyDigest } from '../hooks/use-weekly-digest';

const DAYS = [
  { value: '5', label: 'Viernes' },
  { value: '6', label: 'Sábado' },
  { value: '0', label: 'Domingo' },
];
/** De 14:00 a 20:30, cada media hora (lo que acepta la API). */
const HOURS = Array.from({ length: 14 }, (_, i) => {
  const time = `${14 + Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`;
  return { value: time, label: time };
});
const guardians = (n: number) => (n === 1 ? '1 tutor' : `${n} tutores`);

/** Aviso semanal al celular de cada tutor. Todo se guarda al tocarlo, con «Deshacer». */
export function WeeklyDigestPanel() {
  const { settings, isLoading, isSubmitting, saveSwitch } = useWeeklyDigest();
  const dayLabel = (value: string) => DAYS.find((d) => d.value === value)?.label ?? '';

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
        <CalendarCheck className="w-4 h-4" aria-hidden="true" /> Resumen semanal
      </h2>
      <SwissSwitch
        label="Aviso semanal para los tutores"
        description="Un solo aviso por semana en la app, con las faltas y las notas nuevas de cada hijo. No sale en las semanas sin clases ni novedades, y cada tutor puede apagarlo en su perfil."
        checked={settings?.enabled ?? false}
        saving={isSubmitting}
        disabled={!settings}
        onChange={(on) => saveSwitch({ enabled: on }, `Resumen semanal: ${on ? 'encendido' : 'apagado'}`)}
      />
      {!settings && !isLoading && (
        <p className="mt-4 text-caption text-uecg-danger">No se pudo cargar el resumen semanal. Vuelve a abrir la página.</p>
      )}
      {settings?.enabled && (
        <div className="mt-4 grid grid-cols-1 gap-6 border-t border-uecg-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="weekly-day" className="label-swiss block">
              Día del aviso
            </label>
            <SwissFormSelect
              id="weekly-day"
              options={DAYS}
              searchable={false}
              value={String(settings.weekday)}
              disabled={isSubmitting}
              onChange={(e) =>
                saveSwitch({ weekday: Number(e.target.value) }, `Resumen semanal: ${dayLabel(e.target.value).toLowerCase()}`)
              }
            />
          </div>
          <div>
            <label htmlFor="weekly-time" className="label-swiss block">
              Hora del aviso semanal
            </label>
            <SwissFormSelect
              id="weekly-time"
              options={HOURS}
              searchable={false}
              value={settings.time}
              disabled={isSubmitting}
              onChange={(e) => saveSwitch({ time: e.target.value }, `Resumen semanal: ${e.target.value}`)}
            />
          </div>
          <div className="sm:col-span-2">
            <p className="label-swiss">Ejemplo</p>
            <div className="border border-uecg-line bg-uecg-surface p-3">
              <p className="text-xs font-black text-uecg-text">Resumen de la semana</p>
              <p className="mt-1 text-caption leading-relaxed text-uecg-text">Ana: 0 faltas, 2 notas nuevas.</p>
            </div>
            <p className="mt-2 text-caption leading-relaxed text-uecg-gray">
              Llega a {guardians(settings.recipients)} con cuenta en la app
              {settings.optedOut > 0 && `; ${guardians(settings.optedOut)} lo ${settings.optedOut === 1 ? 'apagó' : 'apagaron'}`}.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
