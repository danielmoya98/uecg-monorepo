import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSocket } from '@/features/identity/providers/socket-provider';
import { InstitutionsService } from '../api/institutions.service';
import type { CampaignSettingsPayload } from '../types/institutions.types';
import { apiErrorMessage } from '@/shared/api/api-error'
import { useSaveFeedback } from '@/shared/hooks/use-save-feedback';

export const useCampaignSettings = () => {
  const queryClient = useQueryClient();
  const socket = useSocket();

  const { data: settings, isLoading } = useQuery<CampaignSettingsPayload, Error>({
    queryKey: ['campaignSettings'],
    queryFn: InstitutionsService.getCampaignSettings,
  });

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['campaignSettings'] });
    };
    socket.on('institution-updated', handleUpdate);
    return () => {
      socket.off('institution-updated', handleUpdate);
    };
  }, [socket, queryClient]);

  const saveFeedback = useSaveFeedback();
  const mutation = useMutation<CampaignSettingsPayload, Error, CampaignSettingsPayload>({
    mutationFn: InstitutionsService.updateCampaignSettings,
    onSuccess: () => {
      toast.success('CONFIGURACIÓN DE LA CAMPAÑA GUARDADA');
      queryClient.invalidateQueries({ queryKey: ['campaignSettings'] });
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, 'No se pudo guardar la configuración de campaña.'));
    },
  });

  return {
    settings,
    isLoading,
    isSubmitting: mutation.isPending,
    // «Guardando…» → «✓ Guardado» (1,5 s): la página de configuración no se cierra al guardar.
    isSaved: saveFeedback.saved,
    saveSettings: (data: CampaignSettingsPayload) =>
      saveFeedback.track(mutation.mutateAsync(data).then(() => true)).then((ok) => ok === true),
  };
};
