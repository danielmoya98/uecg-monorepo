import { EventReminderService } from '../api/institutions.service';
import type { EventReminderSettings } from '../types/institutions.types';
import { useInstitutionSettings } from './use-institution-settings';

const KEY = ['eventReminder'] as const;

export const useEventReminder = () =>
  useInstitutionSettings<EventReminderSettings>({
    queryKey: KEY,
    load: EventReminderService.get,
    update: EventReminderService.update,
    savedMessage: 'Recordatorio guardado',
    errorMessage: 'No se pudo guardar el recordatorio de eventos.',
  });
