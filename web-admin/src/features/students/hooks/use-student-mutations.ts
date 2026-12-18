import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { StudentsService } from "../api/students.service";
import { offerUndo } from "@/shared/lib/optimistic";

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

  // 2. Folder físico: reversible y sin efectos externos → sin confirmación, con «Deshacer»
  //    (DECISIONES_UX §2.2). Antes «Desmarcar fólder» volvía a marcarlo.
  const refreshPopulation = () => {
    queryClient.invalidateQueries({ queryKey: ["students_population"] });
    refetchTable?.();
  };
  const markPhysicalMutation = useMutation({
    mutationFn: (v: { enrollmentId: string; studentName: string; received: boolean }) =>
      StudentsService.setPhysicalFolder(v.enrollmentId, v.received),
    onSuccess: (_data, v) => {
      refreshPopulation();
      offerUndo({
        message: v.received
          ? `Folder físico de ${v.studentName} marcado como entregado`
          : `Folder físico de ${v.studentName} desmarcado`,
        undo: () => StudentsService.setPhysicalFolder(v.enrollmentId, !v.received).then(refreshPopulation),
      });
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
