import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { toast } from "sonner";
import { apiErrorMessage } from "@/shared/api/api-error";
import { IdentityService } from "@/features/identity/api/identity.service";
import BaseStudentCarnetDrawer from "@/features/identity/components/student-carnet-drawer";
import type { Enrollment, CarnetReissueReason, QRAccessResult } from "@/features/identity/types/identity.types";
import type { StudentRow } from '../types/student-row'

interface StudentCarnetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  enrollment: StudentRow | null;
  /** Gestión activa (año impreso en el carnet). */
  academicYear?: Enrollment["academicYear"];
}

export default function StudentCarnetDrawer({ isOpen, onClose, enrollment, academicYear }: StudentCarnetDrawerProps) {
  const queryClient = useQueryClient();
  const { can } = useRouteContext({ from: "/_authenticated" });
  const canManageIdentity = can("create:any", "Identity") || can("manage:all", "all");

  // El ID del estudiante puede estar anidado o plano según la vista (Grid vs Table)
  const studentId = enrollment?.studentId || enrollment?.student?.id || "";

  // 1. Obtener la data del QR
  const { data: qrData, isLoading: isLoadingQr } = useQuery({
    queryKey: ["student_qr", studentId],
    queryFn: () => IdentityService.getStudentQR(studentId),
    enabled: isOpen && !!studentId,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["student_qr", studentId] });
    queryClient.invalidateQueries({ queryKey: ["students_population"] });
  };
  const onDone = (fallback: string) => (res: QRAccessResult | undefined) => {
    refresh();
    toast.success(res?.message || fallback);
  };
  const onFail = (fallback: string) => (err: unknown) => toast.error(apiErrorMessage(err, fallback));
  const requireId = () => {
    if (!studentId) throw new Error("ID de estudiante no disponible");
    return studentId;
  };

  // 2. Emitir carnet (si ya había uno activo, el anterior deja de funcionar)
  const generateMutation = useMutation({
    mutationFn: () => IdentityService.generateQR(requireId()),
    onSuccess: onDone("Carnet emitido."),
    onError: onFail("No se pudo emitir el carnet."),
  });

  // 3. Anular el carnet actual
  const revokeMutation = useMutation({
    mutationFn: (note?: string) => IdentityService.revokeQR(requireId(), note),
    onSuccess: onDone("Carnet anulado."),
    onError: onFail("No se pudo anular el carnet."),
  });

  // 4. Reponer por pérdida o deterioro (anula y emite en un solo paso)
  const reissueMutation = useMutation({
    mutationFn: (input: { reason: CarnetReissueReason; note?: string }) =>
      IdentityService.reissueQR(requireId(), input.reason, input.note),
    onSuccess: onDone("Carnet repuesto."),
    onError: onFail("No se pudo reponer el carnet."),
  });

  // Adaptación de los datos del estudiante para cumplir con la interfaz requerida por el PDF y el carnet
  // Antes se pasaba la fila tal cual: el curso llegaba como texto y el carnet lo imprimía vacío.
  const adaptedEnrollment: Enrollment | null = enrollment
    ? {
        id: enrollment.id,
        student: {
          id: studentId,
          names: enrollment.student?.names || enrollment.names || "Estudiante",
          lastNamePaterno: enrollment.student?.lastNamePaterno || enrollment.lastNamePaterno,
          lastNameMaterno: enrollment.student?.lastNameMaterno || enrollment.lastNameMaterno,
          // El CI llega legible desde /identity/qr (en la base está cifrado).
          ci: qrData?.ci || undefined,
          rudeCode: enrollment.student?.rudeCode,
        },
        classroom: {
          id: enrollment.classroomInfo?.id ?? "",
          grade: enrollment.classroomInfo?.grade ?? "",
          section: enrollment.classroomInfo?.section ?? "",
          shift: enrollment.classroomInfo?.shift ?? "",
          level: enrollment.classroomInfo?.level ?? "",
        },
        academicYear: academicYear ?? { id: "", year: new Date().getFullYear(), status: "ACTIVE" },
      }
    : null;

  return (
    <BaseStudentCarnetDrawer
      isOpen={isOpen}
      onClose={onClose}
      enrollment={adaptedEnrollment}
      qrData={qrData || null}
      isLoadingQr={isLoadingQr}
      isGenerating={generateMutation.isPending}
      isRevoking={revokeMutation.isPending}
      isReissuing={reissueMutation.isPending}
      onGenerate={() => generateMutation.mutate()}
      onRevoke={(note) => revokeMutation.mutate(note)}
      onReissue={(reason, note) => reissueMutation.mutateAsync({ reason, note })}
      canManageIdentity={canManageIdentity}
    />
  );
}
