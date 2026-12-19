import type { ReactNode } from 'react'
import { Check, Printer, X } from "lucide-react";
import { SwissEmptyState } from "@/shared/ui";
import { Spinner, Skeleton, Button, IconButton } from '@/shared/ui'
import type { EnrollmentRow } from "../types/enrollments.types";

interface EnrollmentsGridProps {
  enrollments: EnrollmentRow[];
  isPending: boolean;
  isFetching: boolean;
  generatingPdfId: string | null;
  onPrint: (id: string, studentName?: string) => void;
  onApprove: (enrollment: EnrollmentRow) => void;
  onReject: (id: string, studentName?: string) => void;
  canManage: boolean;
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode;
}

const getBadgeStyles = (type: string) => {
  if (type === "NUEVO") return "bg-uecg-dark text-white border-uecg-dark";
  if (type === "TRASPASO") return "bg-yellow-500 text-white border-yellow-500";
  return "bg-uecg-blue text-white border-uecg-blue";
};

const getLabelStyles = (type: string) => {
  if (type === "NUEVO") return "bg-gray-100 text-uecg-dark border-gray-200";
  if (type === "TRASPASO") return "bg-yellow-50 text-yellow-700 border-yellow-200";
  return "bg-blue-50 text-uecg-blue border-blue-100";
};

export default function EnrollmentsGrid({
  enrollments,
  isPending,
  isFetching,
  generatingPdfId,
  onPrint,
  onApprove,
  onReject,
  canManage,
    emptyState,
}: EnrollmentsGridProps) {
  return (
    <div
      className={`transition-opacity duration-200 pb-16 ${
        isFetching && !isPending ? "opacity-50 pointer-events-none" : "opacity-100"
      }`}
    >
      {isPending ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton
              key={`skeleton-enrollment-${i}`} className="border border-uecg-line h-[200px] shadow-sm" />
          ))}
        </div>
      ) : enrollments.length === 0 ? (
        <div className="border border-uecg-line bg-white shadow-sm">
          {emptyState ?? (<SwissEmptyState
            title="Bandeja Vacía"
            description="No hay solicitudes pendientes de revisión."
          />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {enrollments.map((req: EnrollmentRow, index: number) => {
            const initial = req.studentName.charAt(0).toUpperCase();

            return (
              <div
                key={req.id}
                className="border border-uecg-line bg-white shadow-sm flex flex-col justify-between hover:border-uecg-blue hover:shadow-md transition-all duration-300 animate-in fade-in zoom-in-95 group fill-mode-both"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {/* Cabecera del Card */}
                <div className="p-5 flex items-start gap-4">
                  <div
                    className={`w-12 h-12 flex items-center justify-center font-black text-xl shadow-inner shrink-0 ${getBadgeStyles(
                      req.type
                    )}`}
                  >
                    {initial}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black uppercase tracking-tight text-xs text-uecg-dark truncate group-hover:text-uecg-blue transition-colors">
                      {req.studentName}
                    </p>
                    <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-0.5 truncate">
                      CI: {req.ci}
                    </p>
                    <p className="text-micro font-black text-uecg-text uppercase tracking-widest mt-1.5 truncate">
                      {req.classroom}
                    </p>
                  </div>
                </div>

                {/* Subheader / Metadata */}
                <div className="px-5 py-3 bg-gray-50/50 border-t border-b border-uecg-line flex items-center justify-between">
                  <span
                    className={`text-micro font-black uppercase tracking-widest px-2 py-0.5 border ${getLabelStyles(
                      req.type
                    )}`}
                  >
                    {req.type}
                  </span>
                  <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    {req.date}
                  </span>
                </div>

                {/* Botones de acción */}
                <div className="p-3 bg-white flex items-center justify-between gap-2">
                  <IconButton label="Ver ficha RUDE" size="sm"
                    onClick={() => onPrint(req.id, req.studentName)}
                    disabled={generatingPdfId === req.id}
                  >
                    {generatingPdfId === req.id ? (
                      <Spinner size="md" label="" className="text-uecg-blue" />
                    ) : (
                      <Printer className="w-4 h-4" />
                    )}
                  </IconButton>

                  {canManage && (
                    <div className="flex items-center gap-1.5">
                      <Button variant="danger-outline" size="sm"
                        onClick={() => onReject(req.id, req.studentName)}
                        title="Rechazar Inscripción"
                      >
                        <X className="w-3.5 h-3.5" /> Rechazar
                      </Button>
                      <Button variant="dark" size="sm"
                        onClick={() => onApprove(req)}
                        title="Aprobar Inscripción"
                      >
                        <Check className="w-3.5 h-3.5" /> Aprobar
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
