import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSocket } from '@/features/identity/providers/socket-provider';
import { apiErrorMessage } from '@/shared/api/api-error';
import { useSaveFeedback } from '@/shared/hooks/use-save-feedback';
import { offerUndo } from '@/shared/lib/optimistic';

interface Options<T> {
  /** Constante del módulo. */
  queryKey: readonly [string];
  load: () => Promise<T>;
  /** La API guarda solo los campos que recibe. */
  update: (patch: Partial<T>) => Promise<T>;
  savedMessage: string;
  errorMessage: string;
}

/** Bloque de ajustes de la institución: formulario con «Guardar» e interruptores que guardan al tocarlos. */
export function useInstitutionSettings<T extends object>({ queryKey, load, update, savedMessage, errorMessage }: Options<T>) {
  const queryClient = useQueryClient();
  const socket = useSocket();
  const [key] = queryKey;
  const { data: settings, isLoading } = useQuery<T, Error>({ queryKey: [key], queryFn: load });

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      void queryClient.invalidateQueries({ queryKey: [key] });
    };
    socket.on('institution-updated', handleUpdate);
    return () => {
      socket.off('institution-updated', handleUpdate);
    };
  }, [socket, queryClient, key]);

  const saveFeedback = useSaveFeedback();
  const mutation = useMutation<T, Error, Partial<T>>({
    mutationFn: update,
    onSuccess: (_saved, patch) => {
      queryClient.setQueryData<T>([key], (old) => (old ? { ...old, ...patch } : old));
      return queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, errorMessage));
    },
  });

  return {
    settings,
    isLoading,
    isSubmitting: mutation.isPending,
    // «Guardando…» → «✓ Guardado» (1,5 s): la página de configuración no se cierra al guardar.
    isSaved: saveFeedback.saved,
    saveSettings: (data: Partial<T>) =>
      saveFeedback
        .track(
          mutation.mutateAsync(data).then(() => {
            toast.success(savedMessage);
            return true;
          }),
        )
        .then((ok) => ok === true),
    /** Un interruptor: guarda al tocarlo y ofrece «Deshacer» con el valor anterior. */
    saveSwitch: (patch: Partial<T>, message: string) => {
      if (!settings) return;
      const previous = Object.fromEntries(Object.keys(patch).map((k) => [k, settings[k as keyof T]])) as Partial<T>;
      void mutation.mutateAsync(patch).then(
        () => offerUndo({ message, undo: () => mutation.mutateAsync(previous) }),
        () => undefined, // el error ya se avisó
      );
    },
  };
}
