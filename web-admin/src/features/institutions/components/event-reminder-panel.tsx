import { CalendarClock } from 'lucide-react';
import { SwissFormSelect, SwissSwitch } from '@/shared/ui';
import { useEventReminder } from '../hooks/use-event-reminder';
import { halfHours } from './half-hours';

const HOURS = halfHours(11);

/** Aviso la víspera de lo que trae el calendario. Todo se guarda al tocarlo, con «Deshacer». */
export function EventReminderPanel() {
  const { settings, isLoading, isSubmitting, saveSwitch } = useEventReminder();

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
        <CalendarClock className="w-4 h-4" aria-hidden="true" /> Recordatorio de eventos
      </h2>
      <SwissSwitch
        label="Aviso el día anterior"
        description="Avisa en la app y en el panel los eventos, feriados, descansos, suspensiones y cierres de trimestre del día siguiente, y a cada familia los exámenes y entregas de su curso. Los eventos se anotan en Años Lectivos → «Eventos»."
        checked={settings?.enabled ?? false}
        saving={isSubmitting}
        disabled={!settings}
        onChange={(on) => saveSwitch({ enabled: on }, `Recordatorio de eventos: ${on ? 'encendido' : 'apagado'}`)}
      />
      {!settings && !isLoading && (
        <p className="mt-4 text-caption text-uecg-danger">No se pudo cargar el recordatorio. Vuelve a abrir la página.</p>
      )}
      {settings?.enabled && (
        <div className="mt-4 grid grid-cols-1 gap-6 border-t border-uecg-line pt-4 md:grid-cols-3">
          <div>
            <label htmlFor="reminder-time" className="label-swiss block">
              Hora del recordatorio
            </label>
            <SwissFormSelect
              id="reminder-time"
              options={HOURS}
              searchable={false}
              value={settings.time}
              disabled={isSubmitting}
              onChange={(e) => saveSwitch({ time: e.target.value }, `Recordatorio de eventos: ${e.target.value}`)}
            />
          </div>
          <div className="md:col-span-2">
            <p className="label-swiss">El aviso de hoy</p>
            <div className="border border-uecg-line bg-uecg-surface p-3">
              {settings.preview ? (
                <>
                  <p className="text-xs font-black text-uecg-text">{settings.preview.title}</p>
                  <p className="mt-1 whitespace-pre-line text-caption leading-relaxed text-uecg-text">{settings.preview.message}</p>
                </>
              ) : (
                <p className="text-caption text-uecg-gray">Mañana no hay nada en el calendario del colegio.</p>
              )}
            </div>
            <p className="mt-2 text-caption leading-relaxed text-uecg-gray">Cada persona recibe solo lo que le corresponde. Los exámenes y entregas se suman al aviso de cada familia.</p>
          </div>
        </div>
      )}
    </section>
  );
}
