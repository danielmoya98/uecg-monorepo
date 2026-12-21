import { api } from '@/shared/api/client';
import type {
  Institution,
  InstitutionPayload,
  CampaignSettingsPayload,
  AttendanceSettingsPayload,
  DailyDigestSettings,
  WeeklyDigestSettings,
  EventReminderSettings,
} from '../types/institutions.types';

export const InstitutionsService = {
  /**
   * Obtiene la ficha de la institución actual.
   */
  getCurrent: async (): Promise<Institution | null> => {
    try {
      const response = await api.get('/institutions/current');
      const data = response.data;
      if (data && typeof data === 'object' && 'id' in data) {
        return data as Institution;
      }
      if (data?.data && typeof data.data === 'object' && 'id' in data.data) {
        return data.data as Institution;
      }
      return null;
    } catch {
      const response = await api.get('/institutions?limit=1');
      const data = response.data;
      const list = Array.isArray(data) ? data : data?.data || [];
      return list.length > 0 ? list[0] : null;
    }
  },

  /**
   * Crea la ficha institucional en el sistema con clave de idempotencia robusta.
   */
  create: async (data: InstitutionPayload): Promise<Institution> => {
    const uuid =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });

    const response = await api.post('/institutions', data, {
      headers: { 'x-idempotency-key': uuid },
    });
    return response.data;
  },

  /**
   * Actualiza la ficha de una institución específica por ID.
   */
  update: async (id: string, data: InstitutionPayload): Promise<Institution> => {
    const response = await api.patch(`/institutions/${id}`, data);
    return response.data;
  },

  /**
   * Obtiene la configuración de la campaña de actualización digital RUDE.
   */
  getCampaignSettings: async (): Promise<CampaignSettingsPayload> => {
    const response = await api.get('/institutions/campaign-settings');
    return response.data;
  },

  /**
   * Actualiza la configuración de la campaña RUDE.
   */
  updateCampaignSettings: async (data: Partial<CampaignSettingsPayload>): Promise<CampaignSettingsPayload> => {
    const response = await api.patch('/institutions/campaign-settings', data);
    return response.data;
  },

  /**
   * Obtiene la configuración de asistencia y tolerancias.
   */
  getAttendanceSettings: async (): Promise<AttendanceSettingsPayload> => {
    const response = await api.get('/institutions/attendance-settings');
    return response.data;
  },

  /**
   * Actualiza la configuración de asistencia.
   */
  updateAttendanceSettings: async (
    data: Partial<AttendanceSettingsPayload>,
  ): Promise<AttendanceSettingsPayload> => {
    const response = await api.patch('/institutions/attendance-settings', data);
    return response.data;
  },
};
/** Resumen diario por push para Dirección. */
export const DailyDigestService = {
  get: async (): Promise<DailyDigestSettings> => (await api.get('/daily-digest')).data,
  update: async ({ enabled, time }: Partial<DailyDigestSettings>): Promise<DailyDigestSettings> =>
    (await api.patch('/daily-digest', { enabled, time })).data,
};
/** Recordatorio por push el día antes de cada evento. */
export const EventReminderService = {
  get: async (): Promise<EventReminderSettings> => (await api.get('/school-events/reminders')).data,
  update: async ({ enabled, time }: Partial<EventReminderSettings>): Promise<EventReminderSettings> =>
    (await api.patch('/school-events/reminders', { enabled, time })).data,
};
/** Resumen semanal por push para los tutores. */
export const WeeklyDigestService = {
  get: async (): Promise<WeeklyDigestSettings> => (await api.get('/weekly-digest')).data,
  update: async ({ enabled, weekday, time }: Partial<WeeklyDigestSettings>): Promise<WeeklyDigestSettings> =>
    (await api.patch('/weekly-digest', { enabled, weekday, time })).data,
};

export type { InstitutionPayload, CampaignSettingsPayload, AttendanceSettingsPayload };
