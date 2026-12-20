import { InstitutionsService } from '../api/institutions.service';
import type { AttendanceSettingsPayload } from '../types/institutions.types';
import { useInstitutionSettings } from './use-institution-settings';

const KEY = ['attendanceSettings'] as const;

export const useAttendanceSettings = () =>
  useInstitutionSettings<AttendanceSettingsPayload>({
    queryKey: KEY,
    load: InstitutionsService.getAttendanceSettings,
    update: InstitutionsService.updateAttendanceSettings,
    savedMessage: 'Reglas de asistencia guardadas',
    errorMessage: 'No se pudieron guardar las reglas de asistencia.',
  });
