import type { ReactNode } from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { useState } from "react";
import { Eye, Trash2, Printer, QrCode, Users, Bell, FolderCheck, Award, History, NotebookPen, MessageCircle } from "lucide-react";
import { SwissTableContainer, SwissEmptyState, SwissCopyButton, SelectBox } from "@/shared/ui";
import type { BatchSelection } from "@/shared/hooks";
import { Spinner, Skeleton, RowActions, SortTh } from '@/shared/ui'
import type { StudentRow } from '../types/student-row'
import { FULL_CAPABILITIES, type StudentCapabilities } from "../constants/capabilities";
import { levelClasses } from "@/shared/lib/level-colors"
import { Tooltip } from "@/shared/ui/tooltip"
import { STUDENT_STATUS_HINTS } from "@/shared/constants/glossary";

/** Qué acciones del menú puede usar el rol actual (el API igual las valida) */


interface StudentBadgeProps {
  name: string;
  /** Curso («Secundaria - Segundo "A"»): el avatar toma el color del nivel (IDEAS §11). */
  classroom: string;
}

const genderShort = (g?: string) => (g === "FEMENINO" ? "F" : g === "MASCULINO" ? "M" : "")

const StudentBadge = ({ name, classroom }: StudentBadgeProps) => {
  const initial = name.charAt(0).toUpperCase();

  return (
    <div aria-hidden="true" className={`w-9 h-9 flex items-center justify-center ${levelClasses(classroom, "solid")} font-black text-sm shadow-sm shrink-0 select-none`}>
      {initial}
    </div>
  );
};

interface StudentsTableRowProps {
  student: StudentRow;
  index: number;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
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

const StudentsTableRow = ({
  student,
  index,
  isSelected = false,
  onToggleSelect,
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
}: StudentsTableRowProps) => {
  const [isGeneratingBulletin, setIsGeneratingBulletin] = useState(false);

  const getStatusStyles = (status: string) => {
    switch (status) {
      case "INSCRITO":
        return "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-800";
      case "RETIRADO":
        return "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800";
      case "REVISION_SIE":
      default:
        return "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-400 dark:border-yellow-800";
    }
  };

  const handleDownload = async () => {
    setIsGeneratingBulletin(true);
    try {
      await onDownloadBulletin(student.id, student.studentName);
    } finally {
      setIsGeneratingBulletin(false);
    }
  };

  return (
    <tr
      className={`border-b border-uecg-line dark:border-uecg-line hover:bg-blue-50/20 dark:hover:bg-uecg-surface/40 transition-colors group animate-in fade-in slide-in-from-bottom-2 fill-mode-both ${
        isSelected ? 'bg-blue-50/30 dark:bg-blue-950/20' : ''
      }`}
      style={{ animationDelay: `${index * 25}ms` }}
    >
      {/* Selección para acciones en lote */}
      {onToggleSelect && (
        <td className="px-3 py-3 border-r border-uecg-line text-center w-10">
          <SelectBox label={`Seleccionar a ${student.studentName}`} checked={isSelected} onToggle={() => onToggleSelect(student.id)} />
        </td>
      )}

      {/* Identidad del Estudiante */}
      <td className="px-4 py-3 border-r border-uecg-line">
        <div className="flex items-center gap-3.5">
          <StudentBadge name={student.studentName} classroom={student.classroom} />
          <div className="flex flex-col">
            <p className="font-black uppercase tracking-tight text-xs text-uecg-text">
              {student.studentName}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest">
                {capabilities.manage || student.ci ? `CI: ${student.ci || "S/CI"} • ` : ""}RUDE: {student.rudeCode || "S/R"}
                {genderShort(student.gender) && <span title={student.gender}> • {genderShort(student.gender)}</span>}
              </span>
              {student.ci && (
                <SwissCopyButton text={student.ci} size={10} className="py-0 px-1 text-micro" />
              )}
            </div>
          </div>
        </div>
      </td>

      {/* Curso */}
      <td className="px-4 py-3 border-r border-uecg-line text-xs font-bold text-uecg-text">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className={`w-2 h-2 shrink-0 ${levelClasses(student.classroom, "dot")}`} />
          {student.classroom}
        </span>
      </td>

      {/* Estado Académico */}
      <td className="px-4 py-3 border-r border-uecg-line text-center">
        <Tooltip content={STUDENT_STATUS_HINTS[student.status]}>
          <span tabIndex={0}
          className={`text-micro font-black uppercase tracking-widest px-2.5 py-1 shadow-sm border ${getStatusStyles(student.status)}`}
        >
          {student.status.replace("_", " ")}
        </span>
        </Tooltip>
      </td>

      {/* Folder Físico */}
      <td className="px-4 py-3 border-r border-uecg-line text-center">
        {student.hasPhysicalFolder ? (
          <Tooltip content={"Fólder físico entregado"}>
            <div className="flex items-center justify-center text-green-600 dark:text-green-400" tabIndex={0}>
              <FolderCheck className="w-5 h-5" />
            </div>
          </Tooltip>
        ) : (
          <Tooltip content={"Pendiente de entrega"}>
            <div className="flex items-center justify-center text-gray-300 dark:text-uecg-gray/70" tabIndex={0}>
              <FolderCheck className="w-5 h-5 opacity-40 border-dashed" />
            </div>
          </Tooltip>
        )}
      </td>

      {/* Acciones */}
      <td className="px-4 py-3 text-center">
        {isGeneratingBulletin ? (
          <span className="inline-flex h-8 w-8 items-center justify-center text-uecg-blue" role="status" aria-label="Generando boletín">
            <Spinner size="md" label="" />
          </span>
        ) : (
          <RowActions
            name={student.studentName}
            menuLabel={`Acciones para ${student.studentName}`}
            primary={[{ label: 'Ver expediente RUDE', icon: <Eye />, onSelect: () => onOpenKardex(student.id) }]}
            more={[
              ...(capabilities.identity ? [{ label: 'Generar credencial', icon: <QrCode />, onSelect: () => onOpenCarnet(student) }] : []),
              ...(onOpenGuardians ? [{ label: 'Tutores vinculados', icon: <Users />, onSelect: () => onOpenGuardians(student) }] : []),
              ...(onOpenAnnualReport ? [{ label: 'Boletín anual', icon: <Award />, onSelect: () => onOpenAnnualReport(student) }] : []),
              ...(onOpenObservations ? [{ label: 'Observaciones', icon: <NotebookPen />, onSelect: () => onOpenObservations(student) }] : []),
              ...(onOpenWhatsapp ? [{ label: 'Escribir por WhatsApp', icon: <MessageCircle />, onSelect: () => onOpenWhatsapp(student) }] : []),
              ...(onOpenHistory ? [{ label: 'Historial de cambios', icon: <History />, onSelect: () => onOpenHistory(student) }] : []),
              ...(capabilities.bulletin ? [{ label: 'Ver boletín', icon: <Printer />, onSelect: () => void handleDownload() }] : []),
              ...(capabilities.manage
                ? [
                    {
                      label: student.hasPhysicalFolder ? 'Desmarcar fólder' : 'Marcar fólder físico',
                      icon: <FolderCheck />,
                      separatorBefore: true,
                      onSelect: () => onActionRequest(student.id, student.studentName, 'MARK_PHYSICAL'),
                    },
                    { label: 'Notificar a padres', icon: <Bell />, onSelect: () => onActionRequest(student.id, student.studentName, 'NOTIFY') },
                  ]
                : []),
              ...(capabilities.manage && student.status !== 'RETIRADO'
                ? [{ label: 'Dar de baja', icon: <Trash2 />, tone: 'danger' as const, separatorBefore: true, onSelect: () => onOpenWithdraw(student) }]
                : []),
            ]}
          />
        )}
      </td>
    </tr>
  );
};

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { student: 'Estudiante', course: 'Curso', status: 'Estado' }

interface StudentsTableProps {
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
  /** Sin acciones en lote para el rol, no se pasa y la tabla no muestra casillas. */
  selection?: BatchSelection<StudentRow>;
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode;
  /** Orden elegido: la lista llega ordenada de la API. */
  sort?: TableSort
}

export default function StudentsTable({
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
  selection,
  emptyState,
  sort,
}: StudentsTableProps) {
  return (
    <SwissTableContainer viewId="students" sort={sort} sortColumns={SORT_COLUMNS} isFetching={isFetching} isPending={isPending}>
      <table className="w-full text-left border-collapse">
        {/* Cabecera Fija Sticky */}
        <thead className="sticky top-0 z-20 bg-gray-50 dark:bg-uecg-card border-b border-uecg-line shadow-sm">
          <tr>
            {selection && (
              <th className="px-3 py-3.5 border-r border-uecg-line text-center w-10 bg-gray-50 dark:bg-uecg-card">
                <SelectBox
                  label="Seleccionar a todos los de esta página"
                  checked={selection.isAllSelected}
                  indeterminate={selection.isIndeterminate}
                  onToggle={selection.toggleSelectAll}
                />
              </th>
            )}
            <SortTh sort={sort} column="student" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Estudiante Registrado
            </SortTh>
            <SortTh sort={sort} column="course" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Curso Actual
            </SortTh>
            <SortTh sort={sort} column="status" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center w-36 bg-gray-50 dark:bg-uecg-card">
              Estado Académico
            </SortTh>
            <th className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center w-28 bg-gray-50 dark:bg-uecg-card">
              Folder Físico
            </th>
            <th className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-20 bg-gray-50 dark:bg-uecg-card">
              Acción
            </th>
          </tr>
        </thead>
        <tbody>
          {isPending ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-${i}`} className="border-b border-uecg-line">
                {selection && (
                  <td className="px-3 py-4 border-r border-uecg-line text-center">
                    <Skeleton className="w-4 h-4 mx-auto" />
                  </td>
                )}
                <td className="px-4 py-4 border-r border-uecg-line flex items-center gap-4">
                  <Skeleton className="w-9 h-9 shrink-0" />
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-3 w-44" />
                    <Skeleton className="h-2 w-28" />
                  </div>
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-32" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-20 mx-auto" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-5 mx-auto" />
                </td>
                <td className="px-4 py-4">
                  <Skeleton className="h-4 w-4 mx-auto" />
                </td>
              </tr>
            ))
          ) : enrollments.length === 0 ? (
            <tr>
              <td colSpan={selection ? 6 : 5} className="p-0">
                {emptyState ?? (<SwissEmptyState
                  title="Búsqueda sin resultados"
                  description="No se encontraron estudiantes para los filtros actuales."
                />)}
              </td>
            </tr>
          ) : (
            enrollments.map((student: StudentRow, index: number) => (
              <StudentsTableRow
                key={student.id}
                student={student}
                index={index}
                isSelected={selection?.isSelected(student.id)}
                onToggleSelect={selection?.toggleSelect}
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
            ))
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  );
}
