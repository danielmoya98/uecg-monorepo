import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { IdentityService } from "@/features/identity/api/identity.service";
import BaseStudentCarnetDrawer from "@/features/identity/components/student-carnet-drawer";
import type { Enrollment } from "@/features/identity/types/identity.types";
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

  // 2. Mutación para generar un nuevo código QR criptográfico
  const generateMutation = useMutation({
    mutationFn: () => {
      if (!studentId) throw new Error("ID de estudiante no disponible");
      return IdentityService.generateQR(studentId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student_qr", studentId] });
      queryClient.invalidateQueries({ queryKey: ["students_population"] });
    },
  });

  // 3. Mutación para revocar el código QR existente
  const revokeMutation = useMutation({
    mutationFn: () => {
      if (!studentId) throw new Error("ID de estudiante no disponible");
      return IdentityService.revokeQR(studentId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student_qr", studentId] });
      queryClient.invalidateQueries({ queryKey: ["students_population"] });
    },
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
          ci: enrollment.student?.ci || (enrollment.ci !== "Sin CI" ? enrollment.ci : undefined),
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
      onGenerate={() => generateMutation.mutate()}
      onRevoke={() => revokeMutation.mutate()}
      canManageIdentity={canManageIdentity}
    />
  );
}
