import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AcademicYearsService } from "@/features/academic-years/api/academic-years.service";
import { ClassroomsService } from "@/features/classrooms/api/classrooms.service";
import { apiErrorMessage, type ApiError } from "@/shared/api/api-error";
import { DataUpdatesService } from "../api/data-updates.service";
import type { BroadcastPreviewData, BroadcastResponse, WhatsappTask } from "../types/data-updates.types";

/** Avisos a los tutores para que actualicen la ficha RUDE: a un curso o a todo el colegio. */
export const useBroadcastCenter = (enabled = true) => {
  const [classroomId, setClassroomId] = useState("");
  const [whatsappTasks, setWhatsappTasks] = useState<WhatsappTask[]>([]);

  const { data: currentYear } = useQuery({
    queryKey: ["currentAcademicYear"],
    queryFn: AcademicYearsService.getCurrent,
    enabled,
  });

  const { data: classroomsData, isLoading: isLoadingClassrooms } = useQuery({
    queryKey: ["classrooms", currentYear?.id],
    queryFn: () => ClassroomsService.getAll(1, 100, "", currentYear?.id),
    enabled: enabled && !!currentYear?.id,
  });

  // A quién llegaría el aviso del curso elegido, antes de enviarlo.
  const preview = useQuery<BroadcastPreviewData>({
    queryKey: ["data_updates_broadcast_preview", classroomId],
    queryFn: () => DataUpdatesService.getClassroomBroadcastPreview(classroomId),
    enabled: enabled && !!classroomId,
    staleTime: 0,
  });

  const mutation = useMutation<BroadcastResponse, ApiError, string | null>({
    mutationFn: (id) => (id ? DataUpdatesService.broadcastClassroom(id) : DataUpdatesService.broadcastAll()),
    onSuccess: (data) => {
      toast.success("Aviso enviado", { description: data.message });
      setWhatsappTasks(data.stats?.pendingWhatsApp ?? []);
      setClassroomId("");
    },
    onError: (error) => {
      toast.error("No se pudo enviar el aviso", {
        description: apiErrorMessage(error, "Intenta de nuevo en unos minutos."),
      });
    },
  });

  return {
    classroomId,
    setClassroomId,
    classrooms: classroomsData?.data ?? [],
    isLoadingClassrooms,
    preview,
    whatsappTasks,
    clearWhatsappTasks: () => setWhatsappTasks([]),
    isSending: mutation.isPending,
    /** Resuelve `true` si el aviso salió. Sin curso: a todos los tutores. */
    send: (id: string | null) => mutation.mutateAsync(id).then(() => true, () => false),
  };
};
