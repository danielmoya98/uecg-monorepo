import { useState } from "react";
import { toast } from "sonner";
import { EnrollmentsService } from "../api/enrollments.service";
import { confirm } from '@/shared/ui'

import { asApiError, apiErrorMessage } from '@/shared/api/api-error'
import type { EnrollmentRow } from "../types/enrollments.types";
import { exportPdf } from "@/shared/lib/downloads"

export const useEnrollmentActions = (canManageEnrollments: boolean, refetch: () => void) => {
  const [isApproveDrawerOpen, setIsApproveDrawerOpen] = useState(false);
  const [selectedEnrollmentForApprove, setSelectedEnrollmentForApprove] = useState<EnrollmentRow | null>(null);
  const [generatingPdfId, setGeneratingPdfId] = useState<string | null>(null);

  const handleOpenApproveDrawer = (req: EnrollmentRow) => {
    if (!canManageEnrollments) return toast.error("No tienes permisos para aprobar inscripciones.");
    setSelectedEnrollmentForApprove(req);
    setIsApproveDrawerOpen(true);
  };

  const closeApproveDrawer = () => setIsApproveDrawerOpen(false);

  const handleReject = async (id: string, studentName?: string) => {
    if (!canManageEnrollments) return toast.error("No tienes permisos para rechazar inscripciones.");
    const ok = await confirm({
      title: studentName ? `¿Rechazar la inscripción de ${studentName}?` : '¿Rechazar esta inscripción?',
      consequences: ['La solicitud queda rechazada y bloqueada.', 'El tutor deberá iniciar una nueva.'],
      tone: 'danger',
      confirmLabel: 'Rechazar inscripción',
    });
    if (!ok) return;

    try {
      await EnrollmentsService.reject(id);
      toast.success("Solicitud de inscripción rechazada");
      refetch();
    } catch (caught) {
      const error = asApiError(caught);
      const msg = apiErrorMessage(error, "Error al rechazar la inscripción");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    }
  };

  const handleGeneratePdf = async (id: string, studentName?: string) => {
    if (!canManageEnrollments) return toast.error("Solo Dirección/Secretaría puede generar documentos RUDE.");

    setGeneratingPdfId(id);
    const name = studentName ? ` · ${studentName}` : "";
    await exportPdf({
      title: `Ficha RUDE${name}`,
      errorMessage: "Error al generar el documento RUDE",
      run: async () => {
        const fullData = await EnrollmentsService.getDetails(id);

        // Importaciones dinámicas para no bloquear el bundle inicial
        const { pdf } = await import("@react-pdf/renderer");
        const { default: RudePdfTemplate } = await import("../components/RudePdfTemplate");
        const blob = await pdf(<RudePdfTemplate data={fullData} />).toBlob();
        return { blob, fileName: `RUDE_2026_${fullData.student?.names.replace(/\s+/g, "_") || "Estudiante"}.pdf` };
      },
    });
    setGeneratingPdfId(null);
  };

  return {
    isApproveDrawerOpen,
    selectedEnrollmentForApprove,
    generatingPdfId,
    handleOpenApproveDrawer,
    closeApproveDrawer,
    handleReject,
    handleGeneratePdf,
  };
};
