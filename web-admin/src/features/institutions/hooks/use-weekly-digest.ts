import { WeeklyDigestService } from '../api/institutions.service';
import type { WeeklyDigestSettings } from '../types/institutions.types';
import { useInstitutionSettings } from './use-institution-settings';

const KEY = ['weeklyDigest'] as const;

export const useWeeklyDigest = () =>
  useInstitutionSettings<WeeklyDigestSettings>({
    queryKey: KEY,
    load: WeeklyDigestService.get,
    update: WeeklyDigestService.update,
    savedMessage: 'Resumen semanal guardado',
    errorMessage: 'No se pudo guardar el resumen semanal.',
  });
