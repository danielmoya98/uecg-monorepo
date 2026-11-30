import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ProfileService } from "../api/profile.service";
import type { UserProfile, UpdateProfilePayload } from "../api/profile.service";
import { useAuthStore } from "@/features/auth/store/auth.store";
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

export const useProfileData = () => {
  const queryClient = useQueryClient();

  const { data: profileData, isLoading } = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: ProfileService.getProfile,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const updateProfileMutation = useMutation({
    mutationFn: (data: UpdateProfilePayload) =>
      ProfileService.updateProfile(data),
    onSuccess: (updatedData: Partial<UserProfile> & { user?: Partial<UserProfile> }) => {
      toast.success("PERFIL ACTUALIZADO EXITOSAMENTE");

      const userObj = updatedData?.user || updatedData;

      // 🔄 Sincronización instantánea con el almacén central de sesión (TopBar, Sidebar, Contexto)
      if (userObj?.fullName) {
        useAuthStore.getState().updateUser({
          fullName: userObj.fullName,
        });
      }

      queryClient.setQueryData<UserProfile>(["userProfile"], (oldData) => oldData && ({
        ...oldData,
        ...userObj,
      }));

      // Invalidamos queries para refrescar estado e historial de actividad en tiempo real
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      queryClient.invalidateQueries({ queryKey: ["personal-security-logs"] });
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
    },
    onError: (error: ApiError) => {
      const msg =
        apiErrorMessage(error, "Error al actualizar perfil");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    },
  });

  return {
    profileData,
    isLoading,
    isSubmitting: updateProfileMutation.isPending,
    updateProfile: updateProfileMutation.mutate,
  };
};
