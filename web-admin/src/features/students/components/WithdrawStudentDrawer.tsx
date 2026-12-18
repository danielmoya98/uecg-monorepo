import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import { EnrollmentsService } from "@/features/enrollments/api/enrollments.service";
import { Spinner, Button, SwissFormSelect } from '@/shared/ui'

import type { ApiError } from '@/shared/api/api-error'
import type { StudentRow } from '../types/student-row'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'

const TRANSFER_REASON = "TRASPASO A OTRO ESTABLECIMIENTO";

interface WithdrawStudentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  enrollment: StudentRow | null;
}

export default function WithdrawStudentDrawer({ isOpen, onClose, enrollment }: WithdrawStudentDrawerProps) {
  const [reason, setReason] = useState("");
  const [confirmName, setConfirmName] = useState("");
  const queryClient = useQueryClient();

  // Reset del formulario cuando cambia el estudiante o se abre/cierra
  useResetOnChange([isOpen, enrollment?.id], () => {
    if (isOpen) {
      setReason("");
      setConfirmName("");
    }
  });

  // Mutación para dar de baja
  const mutation = useMutation({
    mutationFn: () => {
      if (!enrollment?.id) throw new Error("ID de inscripción no disponible.");
      // Un traspaso queda como TRASLADO; el resto como RETIRADO. El motivo se guarda en la inscripción.
      const status = reason === TRANSFER_REASON ? "TRASLADO" : "RETIRADO";
      return EnrollmentsService.updateStatus(enrollment.id, status, reason);
    },
    onSuccess: () => {
      toast.success("Estudiante dado de baja.", {
        description: "Se anuló su carnet, se cancelaron sus pases de retiro y se desactivó su cuenta de la app.",
      });
      queryClient.invalidateQueries({ queryKey: ["student_qr"] });
      queryClient.invalidateQueries({ queryKey: ["students_population"] });
      onClose();
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, "Error al retirar al estudiante");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    },
  });

  if (!enrollment) return null;

  const isConfirmed = confirmName.trim().toUpperCase() === enrollment.studentName?.toUpperCase();

  const reasons = [
    TRANSFER_REASON,
    "CAMBIO DE DOMICILIO DE LA FAMILIA",
    "PROBLEMAS DE SALUD",
    "ABANDONO O DESERCIÓN ESCOLAR",
    "DECISIÓN VOLUNTARIA DEL APODERADO",
    "SITUACIÓN DE FUERZA MAYOR",
  ];

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Dar de Baja Alumno"
      kicker="Zona de Alta Seguridad"
      icon="!"
      headerVariant="danger"
      isSubmitting={mutation.isPending}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col h-full">
        {/* Cuerpo */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-gray-50 dark:bg-uecg-card/50 flex flex-col gap-6 custom-scrollbar">
          <div className="border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20 p-4 flex gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-micro font-black uppercase tracking-tight text-red-700 dark:text-red-400 block mb-1">
                Acción Irreversible
              </span>
              <p className="text-micro font-bold text-red-900/80 dark:text-red-300 uppercase tracking-widest leading-relaxed">
                Dar de baja anula su carnet QR, cancela los pases de retiro vigentes y desactiva su cuenta de la app. Las notas y la asistencia se conservan. Si vuelve, se reactiva la cuenta y se emite un carnet nuevo.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-uecg-card p-5 border border-uecg-line shadow-sm flex flex-col gap-4">
            <div>
              <span className="text-micro font-black uppercase text-uecg-gray tracking-widest">Estudiante a Retirar</span>
              <p className="text-xs font-black uppercase text-uecg-dark dark:text-uecg-text mt-0.5">
                {enrollment.studentName}
              </p>
              <p className="text-micro font-bold text-uecg-gray mt-1">C.I.: {enrollment.ci}</p>
            </div>

            {/* Motivo de Retiro */}
            <div className="flex flex-col gap-1.5 border-t border-uecg-line pt-3">
              <label className="label-swiss !mb-0 !text-micro">Motivo del Retiro / Baja</label>
              <SwissFormSelect
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="uecg-field w-full uppercase font-bold"
              >
                <option value="">-- SELECCIONE UN MOTIVO --</option>
                {reasons.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </SwissFormSelect>
            </div>

            {/* Chivato de Confirmación de Nombre */}
            <div className="flex flex-col gap-1.5 mt-2">
              <label className="label-swiss !mb-0 !text-micro text-red-600 dark:text-red-400">
                Para confirmar, escriba el nombre completo del alumno:
              </label>
              <input
                type="text"
                placeholder="ESCRIBA EL NOMBRE COMPLETO..."
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                className="uecg-field w-full uppercase font-bold"
              />
              <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-1">
                Debe coincidir exactamente con el nombre de arriba (fijarse en mayúsculas/acentos).
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="p-5 border-t border-uecg-line bg-gray-50 dark:bg-uecg-card flex gap-3 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 py-3 text-micro font-bold uppercase tracking-widest border border-uecg-line bg-white dark:bg-uecg-surface hover:bg-gray-100 dark:hover:bg-uecg-line-strong text-uecg-gray dark:text-uecg-text transition-colors shadow-sm outline-none cursor-pointer"
          >
            Cancelar
          </button>
          <Button variant="danger" size="lg"
            onClick={() => mutation.mutate()}
            disabled={!reason || !isConfirmed || mutation.isPending} className="flex-[2]"
          >
            {mutation.isPending ? (
              <Spinner size="md" label="" />
            ) : (
              "Confirmar Retiro"
            )}
          </Button>
        </footer>
      </div>
    </DrawerShell>
  );
}
