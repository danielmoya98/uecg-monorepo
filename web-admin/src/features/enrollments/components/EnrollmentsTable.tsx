import type { ReactNode } from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { Check, X, Printer } from "lucide-react";
import { SwissTableContainer, SwissEmptyState } from "@/shared/ui";
import { Spinner, Skeleton, RowActions, SelectBox, FolderTag, SortTh } from '@/shared/ui'
import type { BatchSelection } from '@/shared/hooks'
import type { EnrollmentRow } from "../types/enrollments.types";

// ==========================================
// COMPONENTE VISUAL: Emblema de Estudiante
// ==========================================
const StudentBadge = ({ type, name }: { type: string; name: string }) => {
    const initial = name.charAt(0).toUpperCase();
    let bgColor = "bg-uecg-blue"; // Default (Antiguo)
    if (type === "NUEVO") bgColor = "bg-uecg-dark";
    if (type === "TRASPASO") bgColor = "bg-yellow-500";

    return (
        <div
            className={`w-9 h-9 flex items-center justify-center ${bgColor} text-white font-black text-sm shadow-sm shrink-0 select-none`}
        >
            {initial}
        </div>
    );
};

// ==========================================
// COMPONENTE SRP: Fila de la Tabla
// ==========================================
interface EnrollmentsTableRowProps {
    req: EnrollmentRow;
    index: number;
    generatingPdfId: string | null;
    onPrint: (id: string, studentName?: string) => void;
    onApprove: (enrollment: EnrollmentRow) => void;
    onReject: (id: string, studentName?: string) => void;
    canManage: boolean;
    selection?: BatchSelection<EnrollmentRow>;
}

const EnrollmentsTableRow = ({
    req,
    index,
    generatingPdfId,
    onPrint,
    onApprove,
    onReject,
    canManage,
    selection,
}: EnrollmentsTableRowProps) => {
    return (
        <tr
            className="border-b border-uecg-line hover:bg-blue-50/20 dark:hover:bg-uecg-surface/40 transition-colors group animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
            style={{ animationDelay: `${index * 25}ms` }}
        >
            {selection && (
                <td className="px-3 py-3 border-r border-uecg-line text-center w-10">
                    <SelectBox
                        label={`Seleccionar la solicitud de ${req.studentName}`}
                        checked={selection.isSelected(req.id)}
                        onToggle={() => selection.toggleSelect(req.id)}
                    />
                </td>
            )}
            <td className="px-4 py-3 border-r border-uecg-line">
                <div className="flex items-center gap-3.5">
                    <StudentBadge type={req.type} name={req.studentName} />
                    <div className="flex flex-col">
                        <p className="font-black uppercase tracking-tight text-xs text-uecg-text">{req.studentName}</p>
                        <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-0.5">
                            CI: {req.ci || "S/CI"}
                        </p>
                        {req.classroom && (
                            <p className="text-micro font-black text-uecg-blue dark:text-blue-400 uppercase tracking-widest mt-0.5">
                                {req.classroom}
                            </p>
                        )}
                        {req.hasPhysicalFolder && <FolderTag />}
                    </div>
                </div>
            </td>
            <td className="px-4 py-3 border-r border-uecg-line">
                <span
                    className={`text-micro font-black uppercase tracking-widest px-2.5 py-1 shadow-sm border ${
                        req.type === "NUEVO"
                            ? "bg-uecg-dark text-white border-transparent"
                            : req.type === "TRASPASO"
                              ? "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-400 dark:border-yellow-800"
                              : "bg-blue-50 text-uecg-blue border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800"
                    }`}
                >
                    {req.type}
                </span>
            </td>
            <td className="px-4 py-3 border-r border-uecg-line text-caption font-bold text-uecg-gray text-center">
                {req.date}
            </td>
            
            {canManage && (
                <td className="px-4 py-3 text-center">
                    {generatingPdfId === req.id ? (
                        <span className="inline-flex h-8 w-8 items-center justify-center text-uecg-blue" role="status" aria-label="Generando PDF">
                            <Spinner size="md" label="" />
                        </span>
                    ) : (
                        <RowActions
                            name={req.studentName}
                            menuLabel={`Acciones de la solicitud de ${req.studentName}`}
                            menuTitle={req.rudeCode ? 'Revisión RUDE · con código SIE' : 'Revisión RUDE'}
                            disabled={generatingPdfId !== null}
                            primary={[
                                { label: 'Aprobar', icon: <Check />, onSelect: () => onApprove(req) },
                                { label: 'Ver ficha RUDE', icon: <Printer />, onSelect: () => onPrint(req.id, req.studentName) },
                            ]}
                            more={[
                                { label: 'Rechazar', icon: <X />, tone: 'danger', separatorBefore: true, onSelect: () => onReject(req.id, req.studentName) },
                            ]}
                        />
                    )}
                </td>
            )}
        </tr>
    );
};

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================
/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { student: 'Estudiante', type: 'Tipo', date: 'Fecha' }

interface EnrollmentsTableProps {
    enrollments: EnrollmentRow[];
    isPending: boolean;
    isFetching: boolean;
    generatingPdfId: string | null;
    onPrint: (id: string, studentName?: string) => void;
    onApprove: (enrollment: EnrollmentRow) => void;
    onReject: (id: string, studentName?: string) => void;
    canManage: boolean;
    /** Sin acciones en lote para el rol, no se pasa y la tabla no muestra casillas. */
    selection?: BatchSelection<EnrollmentRow>;
    /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
    emptyState?: ReactNode;
    /** Orden elegido: la lista llega ordenada de la API. */
    sort?: TableSort
}

export default function EnrollmentsTable({
    enrollments,
    isPending,
    isFetching,
    generatingPdfId,
    onPrint,
    onApprove,
    onReject,
    canManage,
    selection,
    emptyState,
    sort,
}: EnrollmentsTableProps) {
    const columnCount = (canManage ? 4 : 3) + (selection ? 1 : 0);

    return (
        <SwissTableContainer viewId="enrollments" sort={sort} sortColumns={SORT_COLUMNS} isFetching={isFetching} isPending={isPending}>
            <table className="w-full text-left border-collapse">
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
                            Estudiante Solicitante
                        </SortTh>
                        <SortTh sort={sort} column="type" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
                            Tipo Inscripción
                        </SortTh>
                        <SortTh sort={sort} column="date" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center bg-gray-50 dark:bg-uecg-card">
                            Fecha Solicitud
                        </SortTh>
                        {canManage && (
                            <th className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-20 bg-gray-50 dark:bg-uecg-card">
                                Acción
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {isPending ? (
                        Array.from({ length: 5 }).map((_, i) => (
                            <tr key={`skeleton-${i}`} className="border-b border-uecg-line">
                                {selection && (
                                    <td className="px-3 py-4 border-r border-uecg-line">
                                        <Skeleton className="w-4 h-4 mx-auto" />
                                    </td>
                                )}
                                <td className="px-4 py-4 border-r border-uecg-line flex items-center gap-4">
                                    <Skeleton className="w-9 h-9 shrink-0" />
                                    <div className="flex flex-col gap-2">
                                        <Skeleton className="h-3 w-40" />
                                        <Skeleton className="h-2 w-20" />
                                    </div>
                                </td>
                                <td className="px-4 py-4 border-r border-uecg-line">
                                    <Skeleton className="h-5 w-20" />
                                </td>
                                <td className="px-4 py-4 border-r border-uecg-line">
                                    <Skeleton className="h-4 w-24 mx-auto" />
                                </td>
                                {canManage && (
                                    <td className="px-4 py-4">
                                        <Skeleton className="h-4 w-4 mx-auto" />
                                    </td>
                                )}
                            </tr>
                        ))
                    ) : enrollments.length === 0 ? (
                        <tr>
                            <td colSpan={columnCount} className="p-0">
                                {emptyState ?? (<SwissEmptyState
                                    title="Sin Solicitudes"
                                    description="No se encontraron trámites de inscripción registrados."
                                />)}
                            </td>
                        </tr>
                    ) : (
                        enrollments.map((req: EnrollmentRow, index: number) => (
                            <EnrollmentsTableRow
                                key={req.id}
                                req={req}
                                index={index}
                                generatingPdfId={generatingPdfId}
                                onPrint={onPrint}
                                onApprove={onApprove}
                                onReject={onReject}
                                canManage={canManage}
                                selection={selection}
                            />
                        ))
                    )}
                </tbody>
            </table>
        </SwissTableContainer>
    );
}