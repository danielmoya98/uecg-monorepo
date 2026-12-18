import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileCheck2, Zap, RotateCcw, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { DrawerShell } from '@/shared/ui/drawer-shell';
import { AttendanceService } from '../api/attendance.service';
import type { BulkAttendancePayload } from '../types/attendance.types';
import { Spinner, Button } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'
import { Tooltip } from '@/shared/ui/tooltip'

interface StudentAttendanceItem {
  enrollmentId: string;
  student: {
    id: string;
    names: string;
    lastNamePaterno?: string | null;
    lastNameMaterno?: string | null;
  };
  record?: {
    id: string;
    status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
  } | null;
  activeJustification?: {
    id: string;
    reason: string;
    startDate: string;
    endDate: string;
  } | null;
}

interface ExceptionAttendanceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  classroomId: string;
  classPeriodId: string;
  allClassPeriodIds?: string[];
  teacherAssignmentId?: string;
  courseTitle: string;
  date?: string;
  onSuccess?: () => void;
}

export const ExceptionAttendanceDrawer = ({
  isOpen,
  onClose,
  classroomId,
  classPeriodId,
  allClassPeriodIds,
  teacherAssignmentId,
  courseTitle,
  date,
  onSuccess,
}: ExceptionAttendanceDrawerProps) => {
  const queryClient = useQueryClient();
  const targetDate = date || new Date().toISOString().split('T')[0];

  const { data: studentsResponse, isLoading } = useQuery<StudentAttendanceItem[]>({
    queryKey: ['classroomAttendanceForException', classroomId, classPeriodId, targetDate],
    queryFn: () => AttendanceService.getClassroomAttendance(classroomId, classPeriodId, targetDate),
    enabled: isOpen && !!classroomId && !!classPeriodId,
  });

  const [statuses, setStatuses] = useState<Record<string, 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'>>({});

  // Estado inicial desde lo guardado; un refetch con los mismos datos no pisa lo marcado.
  useResetOnChange([studentsResponse], () => {
    if (studentsResponse && Array.isArray(studentsResponse)) {
      const initial: Record<string, 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'> = {};
      for (const item of studentsResponse) {
        if (item.activeJustification) {
          initial[item.enrollmentId] = 'EXCUSED';
        } else if (item.record?.status) {
          initial[item.enrollmentId] = item.record.status;
        } else {
          // 🔥 Marcado por excepción: Por defecto todos están PRESENTES
          initial[item.enrollmentId] = 'PRESENT';
        }
      }
      setStatuses(initial);
    }
  }, { immediate: true });

  const saveMutation = useMutation({
    mutationFn: (payload: BulkAttendancePayload) => AttendanceService.saveBulk(payload),
    onSuccess: () => {
      toast.success('¡Asistencia registrada exitosamente por excepción!');
      queryClient.invalidateQueries({ queryKey: ['attendanceMonitor'] });
      queryClient.invalidateQueries({ queryKey: ['classroomAttendanceForException'] });
      onSuccess?.();
      onClose();
    },
    onError: (err: ApiError) => {
      const msg = apiErrorMessage(err, 'Error al guardar asistencia del curso');
      toast.error(msg);
    },
  });

  if (!isOpen) return null;

  const students = studentsResponse || [];
  const presentCount = Object.values(statuses).filter((s) => s === 'PRESENT').length;
  const lateCount = Object.values(statuses).filter((s) => s === 'LATE').length;
  const absentCount = Object.values(statuses).filter((s) => s === 'ABSENT').length;
  const excusedCount = Object.values(statuses).filter((s) => s === 'EXCUSED').length;

  const handleSetStatus = (enrollmentId: string, status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED') => {
    setStatuses((prev) => ({ ...prev, [enrollmentId]: status }));
  };

  const handleResetAllPresent = () => {
    setStatuses((prev) => {
      const next = { ...prev };
      for (const item of students) {
        if (!item.activeJustification) {
          next[item.enrollmentId] = 'PRESENT';
        }
      }
      return next;
    });
  };

  const handleSave = () => {
    const records = Object.entries(statuses).map(([enrollmentId, status]) => {
      const studentItem = students.find((s) => s.enrollmentId === enrollmentId);
      return {
        enrollmentId,
        status,
        justificationId: studentItem?.activeJustification?.id,
      };
    });

    const payload: BulkAttendancePayload = {
      classroomId,
      teacherAssignmentId,
      classPeriodId,
      classPeriodIds: allClassPeriodIds && allClassPeriodIds.length > 0 ? allClassPeriodIds : [classPeriodId],
      date: targetDate,
      records,
    };

    saveMutation.mutate(payload);
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Marcado Rápido por Excepción"
      kicker={`${courseTitle} • ${targetDate}`}
      icon={<Zap className="w-5 h-5 text-white" />}
      headerVariant="warning"
      maxWidth="max-w-2xl"
      isSubmitting={saveMutation.isPending}
    >
        {/* BARRA DE CONTADORES Y ACCIÓN RÁPIDA */}
        <div className="bg-gray-50 border-b border-uecg-line px-5 py-3 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 text-micro font-black uppercase rounded bg-green-100 text-green-800 border border-green-200">
              P: {presentCount}
            </span>
            <span className="px-2.5 py-1 text-micro font-black uppercase rounded bg-yellow-100 text-yellow-800 border border-yellow-200">
              A: {lateCount}
            </span>
            <span className="px-2.5 py-1 text-micro font-black uppercase rounded bg-red-100 text-red-800 border border-red-200">
              F: {absentCount}
            </span>
            <span className="px-2.5 py-1 text-micro font-black uppercase rounded bg-blue-100 text-blue-800 border border-blue-200">
              L: {excusedCount}
            </span>
          </div>

          <Button variant="secondary" size="sm"
            onClick={handleResetAllPresent}
          >
            <RotateCcw className="w-3 h-3" />
            Reiniciar Todos P
          </Button>
        </div>

        {/* LISTADO DE ESTUDIANTES */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <Spinner size="xl" className="text-uecg-blue" />
              <p className="text-xs font-bold uppercase text-uecg-gray tracking-widest">
                Cargando nómina del curso...
              </p>
            </div>
          ) : students.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-gray-300">
              <AlertCircle className="w-10 h-10 text-gray-400 mx-auto mb-2" />
              <p className="text-xs font-bold uppercase text-gray-500">
                No hay estudiantes inscritos en este curso.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 border border-uecg-line bg-white">
              {students.map((item, index) => {
                const currentStatus = statuses[item.enrollmentId] || 'PRESENT';
                const hasJustification = !!item.activeJustification;
                const fullName = `${item.student.lastNamePaterno || ''} ${item.student.lastNameMaterno || ''} ${item.student.names}`.trim();

                return (
                  <div
                    key={item.enrollmentId}
                    className={`p-3 flex items-center justify-between gap-3 hover:bg-gray-50/80 transition-colors ${
                      currentStatus === 'ABSENT'
                        ? 'bg-red-50/40'
                        : currentStatus === 'LATE'
                        ? 'bg-yellow-50/40'
                        : hasJustification
                        ? 'bg-blue-50/30'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-micro font-mono text-gray-400 w-6 text-right select-none">
                        {index + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black uppercase text-uecg-dark truncate leading-tight">
                          {fullName}
                        </p>
                        {hasJustification && (
                          <span className="inline-flex items-center gap-1 text-micro font-black uppercase text-blue-700 bg-blue-100 border border-blue-200 px-1.5 py-0.5 rounded-2xs mt-1">
                            <FileCheck2 className="w-2.5 h-2.5" />
                            Licencia Aprobada: {item.activeJustification?.reason}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* SELECTOR DE ESTADO */}
                    {hasJustification ? (
                      <span className="px-3 py-1 text-micro font-black uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-300 rounded-sm select-none">
                        Licencia (Fija)
                      </span>
                    ) : (
                      <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-sm border border-gray-200">
                        <Tooltip content={"Presente"}>
                          <button
                            type="button"
                            onClick={() => handleSetStatus(item.enrollmentId, 'PRESENT')}
                            aria-label="Presente"
                            className={`px-2.5 py-1 text-micro font-black rounded-2xs uppercase transition-all cursor-pointer ${
                              currentStatus === 'PRESENT'
                                ? 'bg-green-600 text-white shadow-xs'
                                : 'text-gray-500 hover:text-green-700 hover:bg-white'
                            }`}
                          >
                            P
                          </button>
                        </Tooltip>
                        <Tooltip content={"Atraso"}>
                          <button
                            type="button"
                            onClick={() => handleSetStatus(item.enrollmentId, 'LATE')}
                            aria-label="Atraso"
                            className={`px-2.5 py-1 text-micro font-black rounded-2xs uppercase transition-all cursor-pointer ${
                              currentStatus === 'LATE'
                                ? 'bg-yellow-500 text-white shadow-xs'
                                : 'text-gray-500 hover:text-yellow-700 hover:bg-white'
                            }`}
                          >
                            A
                          </button>
                        </Tooltip>
                        <Tooltip content={"Falta"}>
                          <button
                            type="button"
                            onClick={() => handleSetStatus(item.enrollmentId, 'ABSENT')}
                            aria-label="Falta"
                            className={`px-2.5 py-1 text-micro font-black rounded-2xs uppercase transition-all cursor-pointer ${
                              currentStatus === 'ABSENT'
                                ? 'bg-red-600 text-white shadow-xs'
                                : 'text-gray-500 hover:text-red-700 hover:bg-white'
                            }`}
                          >
                            F
                          </button>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* PIE DE PÁGINA / GUARDAR */}
        <div className="p-5 border-t border-uecg-line bg-gray-50 flex items-center justify-between gap-4">
          <div className="text-caption font-bold text-uecg-gray uppercase tracking-wider">
            Total: <span className="font-black text-uecg-dark">{students.length}</span> alumnos
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saveMutation.isPending}
              className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-gray-900 cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <Button variant="dark"
              onClick={handleSave}
              disabled={saveMutation.isPending || students.length === 0}
            >
              {saveMutation.isPending ? (
                <>
                  <Spinner size="md" label="" />
                  Guardando...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-amber-400 text-amber-400" />
                  Registrar Asistencia del Curso
                </>
              )}
            </Button>
          </div>
        </div>
    </DrawerShell>
  );
};
