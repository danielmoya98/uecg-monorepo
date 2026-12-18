import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, UserCheck2, Trash2, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import { DrawerShell } from '@/shared/ui/drawer-shell';
import { TeacherSubstitutionsService } from '../api/substitutions.service';
import type { TeacherAssignment } from '../types/teacher-assignments.types';
import { Spinner, Button, DateField, IconButton, SwissFormSelect } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

// Las fechas de suplencia se guardan como medianoche UTC: se toma solo el día para no correrlo por zona horaria.
const formatDay = (iso: string) => {
  const [y, m, d] = iso.substring(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export interface TeacherUserItem {
  id: string;
  fullName: string;
  email?: string;
  role?: string;
}

interface CreateSubstitutionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  assignment: TeacherAssignment | null;
  teachers: TeacherUserItem[];
  onSuccess?: () => void;
}

export const CreateSubstitutionDrawer = ({
  isOpen,
  onClose,
  assignment,
  teachers,
  onSuccess,
}: CreateSubstitutionDrawerProps) => {
  const queryClient = useQueryClient();

  const [substituteTeacherId, setSubstituteTeacherId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  // Cargar suplencias existentes para esta asignación
  const { data: substitutions = [], isLoading: isLoadingSubs } = useQuery({
    queryKey: ['teacherSubstitutions', assignment?.id],
    queryFn: () => TeacherSubstitutionsService.getAll({ classroomId: assignment?.classroom?.id }),
    enabled: isOpen && !!assignment?.classroom?.id,
  });

  const assignmentSubstitutions = substitutions.filter(
    (s) => s.teacherAssignmentId === assignment?.id,
  );

  const createMutation = useMutation({
    mutationFn: TeacherSubstitutionsService.create,
    onSuccess: () => {
      toast.success('Relevo o suplencia registrada exitosamente.');
      queryClient.invalidateQueries({ queryKey: ['teacherSubstitutions'] });
      setSubstituteTeacherId('');
      setStartDate('');
      setEndDate('');
      setReason('');
      onSuccess?.();
    },
    onError: (err: ApiError) => {
      const msg = apiErrorMessage(err, 'Error al registrar suplencia');
      toast.error(msg);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: TeacherSubstitutionsService.cancel,
    onSuccess: () => {
      toast.success('Suplencia cancelada exitosamente.');
      queryClient.invalidateQueries({ queryKey: ['teacherSubstitutions'] });
      onSuccess?.();
    },
    onError: (err: ApiError) => {
      const msg = apiErrorMessage(err, 'Error al cancelar suplencia');
      toast.error(msg);
    },
  });

  if (!isOpen || !assignment) return null;

  // Filtrar para que el docente titular no aparezca como suplente de sí mismo
  const availableSubstitutes = teachers.filter((t) => t.id !== assignment.teacher.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!substituteTeacherId) {
      toast.error('Debe seleccionar un docente suplente.');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('Debe especificar fecha de inicio y fin.');
      return;
    }
    if (startDate > endDate) {
      toast.error('La fecha de inicio no puede ser posterior a la fecha de fin.');
      return;
    }

    createMutation.mutate({
      teacherAssignmentId: assignment.id,
      substituteTeacherId,
      startDate,
      endDate,
      reason: reason || undefined,
    });
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Relevo Temporal y Suplencias"
      kicker={`${assignment.subject.name} • Titular: ${assignment.teacher.fullName}`}
      icon={<CalendarClock className="w-5 h-5 text-white" />}
      headerVariant="warning"
      maxWidth="max-w-xl"
      isSubmitting={createMutation.isPending}
    >
        {/* CONTENIDO SCROLLEABLE */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          {/* FORMULARIO DE NUEVA SUPLENCIA */}
          <form onSubmit={handleSubmit} className="border border-uecg-line bg-gray-50 p-5 flex flex-col gap-4 shadow-2xs">
            <h3 className="text-xs font-black uppercase tracking-wider text-uecg-dark flex items-center gap-2 border-b border-gray-200 pb-2">
              <PlusCircle className="w-4 h-4 text-uecg-blue" />
              Asignar Nuevo Suplente
            </h3>

            {/* Docente Suplente */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="substituteTeacherSelect" className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                Docente Suplente:
              </label>
              <SwissFormSelect
                id="substituteTeacherSelect"
                value={substituteTeacherId}
                onChange={(e) => setSubstituteTeacherId(e.target.value)}
                disabled={createMutation.isPending}
                className="uecg-field w-full font-bold uppercase"
              >
                <option value="">-- SELECCIONE PROFESOR SUPLENTE --</option>
                {availableSubstitutes.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.fullName}
                  </option>
                ))}
              </SwissFormSelect>
            </div>

            {/* Fechas de Inicio y Fin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="startDateInput" className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                  Fecha Inicio:
                </label>
                <DateField
                  id="startDateInput"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={createMutation.isPending}
                  className="font-bold uppercase tabular-nums" wrapperClassName="w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="endDateInput" className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                  Fecha Fin:
                </label>
                <DateField
                  id="endDateInput"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={createMutation.isPending}
                  className="font-bold uppercase tabular-nums" wrapperClassName="w-full"
                />
              </div>
            </div>

            {/* Motivo */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reasonInput" className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                Motivo / Justificación:
              </label>
              <input
                id="reasonInput"
                type="text"
                placeholder="Ej. Baja médica o comisión oficial"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={createMutation.isPending}
                className="uecg-field w-full font-medium"
              />
            </div>

            <Button variant="dark" size="lg"
              type="submit"
              disabled={createMutation.isPending} className="mt-2 w-full"
            >
              {createMutation.isPending ? (
                <>
                  <Spinner size="md" label="" />
                  Guardando Suplencia...
                </>
              ) : (
                <>
                  <UserCheck2 className="w-4 h-4" />
                  Registrar Relevo Temporal
                </>
              )}
            </Button>
          </form>

          {/* HISTORIAL / LISTADO DE SUPLENCIAS PARA ESTA MATERIA */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-uecg-dark">
              Suplencias Registradas ({assignmentSubstitutions.length})
            </h3>

            {isLoadingSubs ? (
              <div className="p-8 text-center text-xs font-bold uppercase text-gray-400">
                <Spinner size="md" label="" className="w-5 h-5 mx-auto mb-2 text-uecg-blue" />
                Cargando historial...
              </div>
            ) : assignmentSubstitutions.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-gray-300 bg-gray-50/50">
                <p className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  No hay suplencias registradas para esta materia.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-200 border border-uecg-line bg-white">
                {assignmentSubstitutions.map((sub) => {
                  const isActive = sub.status === 'ACTIVE';

                  return (
                    <div
                      key={sub.id}
                      className="p-4 flex items-start justify-between gap-3 hover:bg-gray-50/60 transition-colors"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 text-micro font-black uppercase rounded ${
                              isActive
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-gray-100 text-gray-600 border border-gray-300'
                            }`}
                          >
                            {sub.status === 'ACTIVE' ? 'ACTIVA' : sub.status}
                          </span>
                          <span className="text-xs font-black uppercase text-uecg-dark truncate">
                            {sub.substituteTeacher?.fullName}
                          </span>
                        </div>

                        <p className="text-micro tabular-nums text-gray-500">
                          Vigencia: {formatDay(sub.startDate)} al {formatDay(sub.endDate)}
                        </p>

                        {sub.reason && (
                          <p className="text-micro text-gray-600 font-medium italic mt-0.5">
                            "{sub.reason}"
                          </p>
                        )}
                      </div>

                      {isActive && (
                        <IconButton label="Cancelar Suplencia" variant="danger" size="xs"
                          onClick={() => cancelMutation.mutate(sub.id)}
                          disabled={cancelMutation.isPending}
                        >
                          <Trash2 className="w-4 h-4" />
                        </IconButton>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* PIE */}
        <div className="p-4 border-t border-uecg-line bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-gray-900 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
    </DrawerShell>
  );
};
