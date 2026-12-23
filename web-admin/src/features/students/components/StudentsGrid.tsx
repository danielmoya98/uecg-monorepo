import type { ReactNode } from 'react'
import { FULL_CAPABILITIES, type StudentCapabilities } from "../constants/capabilities";
import { useState } from "react";
import { Eye, Printer, QrCode, Users, Bell, FolderCheck, Trash2, Award, History, MessageCircle, NotebookPen } from "lucide-react";
import { SwissEmptyState } from "@/shared/ui";
import { Spinner, Skeleton, IconButton } from '@/shared/ui'
import type { StudentRow } from '../types/student-row'
import { levelClasses } from '@/shared/lib/level-colors'
import { LevelBadge } from '@/shared/ui/level-badge'
import { Tooltip } from "@/shared/ui/tooltip";
import { STUDENT_STATUS_HINTS } from "@/shared/constants/glossary";


interface StudentCardProps {
  student: StudentRow;
  index: number;
  onOpenKardex: (id: string) => void;
  onOpenWithdraw: (student: StudentRow) => void;
  onActionRequest: (id: string, name: string, type: "MARK_PHYSICAL" | "NOTIFY") => void;
  onOpenCarnet: (student: StudentRow) => void;
  onOpenGuardians?: (student: StudentRow) => void;
  onOpenAnnualReport?: (student: StudentRow) => void;
  onOpenHistory?: (student: StudentRow) => void;
  onOpenObservations?: (student: StudentRow) => void;
  onOpenWhatsapp?: (student: StudentRow) => void;
  onDownloadBulletin: (id: string, name: string) => void;
  capabilities?: StudentCapabilities;
}

const StudentCard = ({
  student,
  index,
  onOpenKardex,
  onOpenWithdraw,
  onActionRequest,
  onOpenCarnet,
  onOpenGuardians,
  onOpenAnnualReport,
  onOpenHistory,
  onOpenObservations,
  onOpenWhatsapp,
  onDownloadBulletin,
  capabilities = FULL_CAPABILITIES,
}: StudentCardProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const initials = student.studentName.substring(0, 2).toUpperCase();
  // El avatar toma el color del nivel del curso (IDEAS §11); el género va como texto.
  const avatarBg = levelClasses(student.classroom, "soft");
  const genderShort = student.gender === "FEMENINO" ? "F" : student.gender === "MASCULINO" ? "M" : "";

  const getStatusStyles = (status: string) => {
    switch (status) {
      case "INSCRITO":
        return "bg-green-50 text-green-700 border-green-200";
      case "RETIRADO":
        return "bg-red-50 text-red-700 border-red-200";
      case "REVISION_SIE":
      default:
        return "bg-yellow-50 text-yellow-700 border-yellow-200";
    }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      await onDownloadBulletin(student.id, student.studentName);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="border border-uecg-line bg-white shadow-sm flex flex-col justify-between hover:border-uecg-blue hover:shadow-md transition-all duration-300 animate-in fade-in zoom-in-95 group fill-mode-both"
      style={{ animationDelay: `${index * 30}ms` }}
    >
      {/* Header del Card */}
      <div className="p-5 flex items-start gap-4">
        <div className={`w-12 h-12 flex items-center justify-center font-black text-lg shadow-inner shrink-0 border ${avatarBg}`}>
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-black uppercase tracking-tight text-xs text-uecg-dark truncate group-hover:text-uecg-blue transition-colors">
            {student.studentName}
          </p>
          <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-0.5 truncate">
            CI: {student.ci}{genderShort && <span title={student.gender}> • {genderShort}</span>}
          </p>
          <LevelBadge level={student.classroom} className="mt-1.5 max-w-full truncate">
            {student.classroom}
          </LevelBadge>
        </div>
      </div>

      {/* Stats y folder físico */}
      <div className="px-5 py-3 bg-gray-50/50 border-t border-b border-uecg-line flex items-center justify-between">
        <Tooltip content={STUDENT_STATUS_HINTS[student.status]}>
          <span tabIndex={0} className={`text-micro font-black uppercase tracking-widest px-2 py-0.5 border ${getStatusStyles(student.status)}`}>
          {student.status.replace("_", " ")}
        </span>
        </Tooltip>

        <div className="flex items-center gap-1.5">
          <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray">Folder:</span>
          {student.hasPhysicalFolder ? (
            <span className="text-micro font-black text-green-700 uppercase tracking-widest flex items-center gap-1">
              <FolderCheck className="w-3.5 h-3.5" /> Entregado
            </span>
          ) : (
            !capabilities.manage ? (
              <span className="text-micro font-black text-amber-700 uppercase tracking-widest">Pendiente</span>
            ) : (
            <button
              onClick={() => onActionRequest(student.id, student.studentName, "MARK_PHYSICAL")}
              className="text-micro font-black text-yellow-600 hover:text-green-700 uppercase tracking-widest cursor-pointer underline flex items-center gap-0.5"
            >
              Pendiente
            </button>
            )
          )}
        </div>
      </div>

      {/* Botones de acción rápida */}
      <div className="p-3 bg-white flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <IconButton label="Ver Historial / RUDE" size="sm"
            onClick={() => onOpenKardex(student.id)}
          >
            <Eye className="w-4 h-4" />
          </IconButton>
{capabilities.bulletin && (
          <IconButton label="Boletín de notas" size="sm"
            onClick={handleDownload}
            disabled={isGenerating}
          >
            {isGenerating ? <Spinner size="md" label="" /> : <Printer className="w-4 h-4" />}
          </IconButton>
)}
{capabilities.identity && (
          <IconButton label="Identidad Digital" size="sm"
            onClick={() => onOpenCarnet(student)}
          >
            <QrCode className="w-4 h-4" />
          </IconButton>
)}
          {onOpenGuardians && (
            <IconButton label="Tutores vinculados" size="sm"
              onClick={() => onOpenGuardians(student)}
            >
              <Users className="w-4 h-4" />
            </IconButton>
          )}
          {onOpenAnnualReport && (
            <IconButton label="Boletín anual" size="sm"
              onClick={() => onOpenAnnualReport(student)}
            >
              <Award className="w-4 h-4" />
            </IconButton>
          )}
          {onOpenObservations && (
            <IconButton label="Observaciones" size="sm" onClick={() => onOpenObservations(student)}>
              <NotebookPen className="w-4 h-4" />
            </IconButton>
          )}
          {onOpenWhatsapp && (
            <IconButton label="Escribir por WhatsApp" size="sm" onClick={() => onOpenWhatsapp(student)}>
              <MessageCircle className="w-4 h-4" />
            </IconButton>
          )}
          {onOpenHistory && (
            <IconButton label="Historial de cambios" size="sm"
              onClick={() => onOpenHistory(student)}
            >
              <History className="w-4 h-4" />
            </IconButton>
          )}
{capabilities.manage && (
          <IconButton label="Notificar Apoderado" size="sm"
            onClick={() => onActionRequest(student.id, student.studentName, "NOTIFY")}
          >
            <Bell className="w-4 h-4" />
          </IconButton>
)}
        </div>

        {capabilities.manage && student.status !== "RETIRADO" && (
          <IconButton label="Dar de Baja" variant="danger" size="sm"
            onClick={() => onOpenWithdraw(student)}
          >
            <Trash2 className="w-4 h-4" />
          </IconButton>
        )}
      </div>
    </div>
  );
};

interface StudentsGridProps {
  enrollments: StudentRow[];
  isPending: boolean;
  isFetching: boolean;
  onOpenKardex: (id: string) => void;
  onOpenWithdraw: (student: StudentRow) => void;
  onActionRequest: (id: string, name: string, type: "MARK_PHYSICAL" | "NOTIFY") => void;
  onOpenCarnet: (student: StudentRow) => void;
  onOpenGuardians?: (student: StudentRow) => void;
  onOpenAnnualReport?: (student: StudentRow) => void;
  onOpenHistory?: (student: StudentRow) => void;
  onOpenObservations?: (student: StudentRow) => void;
  onOpenWhatsapp?: (student: StudentRow) => void;
  onDownloadBulletin: (id: string, name: string) => void;
  capabilities?: StudentCapabilities;
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode;
}

export default function StudentsGrid({
  enrollments,
  isPending,
  isFetching,
  onOpenKardex,
  onOpenWithdraw,
  onActionRequest,
  onOpenCarnet,
  onOpenGuardians,
  onOpenAnnualReport,
  onOpenHistory,
  onOpenObservations,
  onOpenWhatsapp,
  onDownloadBulletin,
  capabilities = FULL_CAPABILITIES,
  emptyState,
}: StudentsGridProps) {
  return (
    <div className={`transition-opacity duration-200 pb-16 ${isFetching && !isPending ? "opacity-50 pointer-events-none" : "opacity-100"}`}>
      {isPending ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton
              key={`skeleton-grid-${i}`} className="border border-uecg-line h-[180px] shadow-sm" />
          ))}
        </div>
      ) : enrollments.length === 0 ? (
        <div className="border border-uecg-line bg-white dark:bg-uecg-card shadow-sm">
          {emptyState ?? (<SwissEmptyState
            title="Búsqueda sin resultados"
            description="No se encontraron estudiantes para los filtros actuales."
          />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {enrollments.map((student: StudentRow, index: number) => (
            <StudentCard
              key={student.id}
              student={student}
              index={index}
              onOpenKardex={onOpenKardex}
              onOpenWithdraw={onOpenWithdraw}
              onActionRequest={onActionRequest}
              onOpenCarnet={onOpenCarnet}
              onOpenGuardians={onOpenGuardians}
              onOpenAnnualReport={onOpenAnnualReport}
              onOpenHistory={onOpenHistory}
              onOpenObservations={onOpenObservations}
              onOpenWhatsapp={onOpenWhatsapp}
              onDownloadBulletin={onDownloadBulletin}
              capabilities={capabilities}
            />
          ))}
        </div>
      )}
    </div>
  );
}
