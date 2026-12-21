import { DailyDigestService } from '../api/institutions.service';
import type { DailyDigestSettings } from '../types/institutions.types';
import { useInstitutionSettings } from './use-institution-settings';

const KEY = ['dailyDigest'] as const;

export const useDailyDigest = () =>
  useInstitutionSettings<DailyDigestSettings>({
    queryKey: KEY,
    load: DailyDigestService.get,
    update: DailyDigestService.update,
    savedMessage: 'Resumen diario guardado',
    errorMessage: 'No se pudo guardar el resumen diario.',
  });
