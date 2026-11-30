import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { StudentsService } from "../api/students.service";

import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

interface UseStudentMutationsProps {
  onSuccessAction?: () => void;
  refetchTable?: () => void;
}

export const useStudentMutations = ({ onSuccessAction, refetchTable }: UseStudentMutationsProps = {}) => {
  const queryClient = useQueryClient();

  // 1. Mutación para notificar al estudiante/apoderado
  const notifyMutation = useMutation({
    mutationFn: (enrollmentId: string) => StudentsService.notify(enrollmentId),
    onSuccess: (result: { pushSent?: boolean; whatsappLink?: string | null; isUnreachable?: boolean }) => {
      if (result?.isUnreachable) {
        toast.warning("Este tutor no tiene la app ni un teléfono registrado.", {
          description: "Registra su celular en la ficha del estudiante para poder avisarle por WhatsApp.",
        });
      } else if (result?.whatsappLink) {
        // WhatsApp es manual: se prepara el mensaje y quien lo lanzó decide si lo envía.
        toast.success(result.pushSent ? "Aviso enviado a la app del tutor." : "Mensaje de WhatsApp listo.", {
          description: "Abre WhatsApp para enviar el enlace RUDE al tutor.",
          duration: 15000,
          action: { label: "Abrir WhatsApp", onClick: () => window.open(result.whatsappLink!, "_blank", "noopener") },
        });
      } else {
        toast.success("Aviso enviado a la app del tutor.");
      }
      queryClient.invalidateQueries({ queryKey: ["students_population"] });
      refetchTable?.();
      onSuccessAction?.();
    },
    onError: (error: ApiError) => {
      toast.error(apiErrorMessage(error, "No se pudo enviar la notificación."));
    },
  });

  // 2. Mutación para marcar la entrega de folder físico
  const markPhysicalMutation = useMutation({
    mutationFn: (enrollmentId: string) => StudentsService.markPhysicalReceived(enrollmentId),
    onSuccess: () => {
      toast.success("¡Folder físico marcado como ENTREGADO!");
      queryClient.invalidateQueries({ queryKey: ["students_population"] });
      refetchTable?.();
      onSuccessAction?.();
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, "Error al registrar la entrega física");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    },
  });

  return {
    notifyMutation,
    markPhysicalMutation,
  };
};
