import { InstitutionsService } from '../api/institutions.service';
import type { CampaignSettingsPayload } from '../types/institutions.types';
import { useInstitutionSettings } from './use-institution-settings';

const KEY = ['campaignSettings'] as const;

export const useCampaignSettings = () =>
  useInstitutionSettings<CampaignSettingsPayload>({
    queryKey: KEY,
    load: InstitutionsService.getCampaignSettings,
    update: InstitutionsService.updateCampaignSettings,
    savedMessage: 'Ajustes de las fichas RUDE guardados',
    errorMessage: 'No se pudieron guardar los ajustes de las fichas RUDE.',
  });
