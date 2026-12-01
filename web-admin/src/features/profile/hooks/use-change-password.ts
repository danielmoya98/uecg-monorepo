import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ProfileService } from "../api/profile.service";

import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

export const useChangePassword = (onSuccessCallback?: () => void) => {
  const queryClient = useQueryClient();
  const passwordMutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      ProfileService.changePassword(data),
    onSuccess: (res: { data?: { closedSessions?: number } }) => {
      // Al cambiar la clave, la API cierra las sesiones de los demás dispositivos.
      const closed = res?.data?.closedSessions ?? 0;
      toast.success("CONTRASEÑA ACTUALIZADA EXITOSAMENTE", {
        description:
          closed > 0
            ? `Se cerró la sesión en ${closed} ${closed === 1 ? "otro dispositivo" : "otros dispositivos"}.`
            : undefined,
      });
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      if (onSuccessCallback) {
        onSuccessCallback();
      }
    },
    onError: (error: ApiError) => {
      const msg =
        apiErrorMessage(error, "La contraseña actual es incorrecta o hubo un error.");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    },
  });

  return {
    changePassword: passwordMutation.mutate,
    isSubmitting: passwordMutation.isPending,
  };
};
