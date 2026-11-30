import { useState, useEffect, useRef } from "react";
import {
  CheckCircle,
  XCircle,
  ArrowRight,
  ShieldAlert,
  User,
  MapPin,
  Home,
  Users,
  UserPlus,
  AlertTriangle,
  RefreshCw,
  HeartPulse,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import { DataUpdatesService } from "../api/data-updates.service";
import type { DataUpdateRequest, DiffFieldChange, DataUpdateDiff } from "../types/data-updates.types";
import { Spinner, Button } from '@/shared/ui'
import { asApiError, type ApiError, apiErrorMessage } from '@/shared/api/api-error'

const SECTION_ICONS: Record<string, React.ReactNode> = {
  identity: <User className="w-4 h-4 text-uecg-blue" />,
  address: <MapPin className="w-4 h-4 text-uecg-blue" />,
  services: <Home className="w-4 h-4 text-uecg-blue" />,
  special: <HeartPulse className="w-4 h-4 text-uecg-blue" />,
  work: <Briefcase className="w-4 h-4 text-uecg-blue" />,
  family: <Users className="w-4 h-4 text-uecg-blue" />,
};


interface Props {
  isOpen: boolean;
  onClose: () => void;
  request: DataUpdateRequest | null;
  onSuccess: () => void;
  canManage: boolean; // 🔥 Propiedad ABAC inyectada
}

function DiffRow({ change }: { change: DiffFieldChange }) {
  return (
    <div className="flex flex-col gap-2 border-b border-uecg-line/50 py-4 last:border-0 hover:bg-blue-50/20 transition-colors px-4 group">
      <span className="text-micro font-black uppercase tracking-widest text-uecg-gray/70">{change.label}</span>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-micro font-bold tracking-widest uppercase w-full">
        {change.from === null ? (
          <span className="bg-gray-100 text-gray-500 border border-gray-200 px-3 py-1.5 w-full sm:w-[45%] italic">
            Sin dato
          </span>
        ) : (
          <span className="bg-red-50 text-red-600 border border-red-100 px-3 py-1.5 break-words w-full sm:w-[45%] line-through opacity-80 select-none">
            {change.from}
          </span>
        )}
        <ArrowRight className="w-4 h-4 text-uecg-blue shrink-0 hidden sm:block opacity-50 group-hover:opacity-100 transition-opacity" />
        <span className="bg-green-50 text-green-700 border border-green-200 px-3 py-1.5 break-words w-full sm:w-[45%] font-black shadow-sm">
          {change.to ?? "Sin dato"}
        </span>
      </div>
    </div>
  );
}

export const DiffUpdateDrawer = ({ isOpen, onClose, request, onSuccess, canManage }: Props) => {
  const queryClient = useQueryClient();
  const drawerRef = useRef<HTMLDivElement>(null);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  // El servidor calcula el diff contra el expediente actual (ya descifrado).
  const {
    data: diff,
    isLoading,
    isError,
    error: diffError,
    refetch,
    isFetching,
  } = useQuery<DataUpdateDiff>({
    queryKey: ["data_update_diff", request?.id],
    queryFn: () => DataUpdatesService.getDiff(request!.id),
    enabled: !!request?.id && isOpen,
    staleTime: 0,
    gcTime: 0,
  });

  const approveMutation = useMutation({
    mutationFn: () => DataUpdatesService.approve(request!.id),
    onSuccess: () => {
      toast.success("Expediente fusionado correctamente.");
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["data_updates_pending"] });
      onSuccess();
      onClose();
    },
    onError: (error: ApiError) => {
      toast.error(apiErrorMessage(error, "Error al aprobar"));
      // El expediente o la solicitud pudieron cambiar: se vuelve a calcular.
      queryClient.invalidateQueries({ queryKey: ["data_update_diff", request?.id] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => DataUpdatesService.reject(request!.id, rejectReason),
    onSuccess: () => {
      toast.error("Solicitud archivada.");
      setIsRejecting(false);
      setRejectReason("");
      queryClient.invalidateQueries({ queryKey: ["data_updates_pending"] });
      onSuccess();
      onClose();
    },
    onError: (error: ApiError) => toast.error(apiErrorMessage(error, "Error al archivar")),
  });

  const isSubmitting = approveMutation.isPending || rejectMutation.isPending;

  // ACCESIBILIDAD: Focus Trapping y Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape: lo maneja DrawerShell (respeta isSubmitting).
      if (e.key === "Tab") {
        if (!drawerRef.current) return;
        const focusableElements = drawerRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousFocus = document.activeElement as HTMLElement;

    // Enfocar primer elemento interactivo del panel
    setTimeout(() => {
      const firstBtn = drawerRef.current?.querySelector("button:not([disabled])") as HTMLElement;
      firstBtn?.focus();
    }, 100);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [isOpen, onClose, isSubmitting]);

  if (!request) return null;

  const totalChanges = diff?.totalChanges ?? 0;
  const classroomLabel = diff?.classroom
    ? `${diff.classroom.grade} "${diff.classroom.section}" — ${diff.classroom.level}`
    : null;

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Revisión de Cambios"
      kicker="Auditoría de Expediente"
      icon={<ShieldAlert className="w-5 h-5 text-white" />}
      headerVariant="dark"
      isSubmitting={isSubmitting}
      maxWidth="max-w-3xl"
    >
      <div className="flex flex-col flex-1 min-h-0">
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 custom-scrollbar bg-gray-50">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-uecg-gray gap-4">
              <Spinner size="md" label="" className="w-10 h-10 text-uecg-blue opacity-50" />
              <span className="text-micro font-black uppercase tracking-widest animate-pulse">
                Comparando con el expediente actual...
              </span>
            </div>
          ) : isError || !diff ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4 text-center border border-red-200 bg-white p-6 shadow-sm">
              <ShieldAlert className="w-12 h-12 text-red-600 mb-2" />
              <h3 className="text-xs font-black uppercase tracking-widest text-red-700">
                No se pudo cargar la solicitud
              </h3>
              <p className="text-micro font-bold text-red-700/80 uppercase tracking-widest leading-relaxed max-w-xs">
                {apiErrorMessage(asApiError(diffError), "Es posible que ya haya sido procesada o que el estudiante ya no exista.")}
              </p>
              <Button variant="danger-outline"
                onClick={() => refetch()} className="mt-2"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reintentar
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Titular */}
              <div className="border border-uecg-line p-6 bg-white shadow-sm relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-2 bg-uecg-blue"></div>
                <p className="text-micro font-black uppercase tracking-widest text-uecg-gray mb-1">
                  Titular del Expediente Modificado
                </p>
                <p className="text-2xl font-black uppercase tracking-tighter text-uecg-dark leading-none">
                  {diff.student.names}{" "}
                  <span className="text-uecg-blue">
                    {diff.student.lastNamePaterno} {diff.student.lastNameMaterno ?? ""}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest border border-uecg-line bg-gray-50 px-3 py-1.5">
                    CI: {diff.student.ci || "S/N"}
                  </span>
                  {classroomLabel && (
                    <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest border border-uecg-line bg-gray-50 px-3 py-1.5">
                      {classroomLabel}
                    </span>
                  )}
                  <span className="text-micro font-black uppercase tracking-widest px-3 py-1.5 bg-uecg-blue text-white">
                    {totalChanges} {totalChanges === 1 ? "cambio" : "cambios"}
                  </span>
                </div>
                <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray/70 mt-3">
                  Enviado el{" "}
                  {new Date(diff.createdAt).toLocaleString("es-BO", { dateStyle: "medium", timeStyle: "short" })}
                  {isFetching && " · actualizando..."}
                </p>
              </div>

              {/* Aviso: no se puede aprobar */}
              {diff.blockedReason && (
                <div className="flex gap-3 items-start border border-amber-300 bg-amber-50 p-4 text-amber-900">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p className="text-caption font-bold uppercase tracking-wider leading-relaxed">
                    {diff.blockedReason}
                  </p>
                </div>
              )}

              {/* Secciones: solo lo que cambió */}
              {diff.sections.map((section) => (
                <div key={section.key} className="bg-white border border-uecg-line shadow-sm">
                  <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2 bg-gray-100 p-4 border-b border-uecg-line">
                    {SECTION_ICONS[section.key] ?? <User className="w-4 h-4 text-uecg-blue" />}
                    {section.title}
                    <span className="ml-auto text-uecg-blue">{section.changes.length}</span>
                  </h3>
                  <div>
                    {section.changes.map((c) => (
                      <DiffRow key={c.key} change={c} />
                    ))}
                  </div>
                </div>
              ))}

              {/* Tutores */}
              {diff.guardians.length > 0 && (
                <div className="bg-white border border-uecg-line shadow-sm">
                  <h3 className="text-micro font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2 bg-gray-100 p-4 border-b border-uecg-line">
                    <Users className="w-4 h-4 text-uecg-blue" /> Tutores
                    <span className="ml-auto text-uecg-blue">{diff.guardians.length}</span>
                  </h3>
                  {diff.guardians.map((g) => (
                    <div key={`${g.ci}-${g.kind}`} className="border-b border-uecg-line last:border-0">
                      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
                        <span className="text-caption font-black uppercase tracking-tight text-uecg-dark">{g.name}</span>
                        <span className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                          {g.relationship} · CI {g.ci}
                        </span>
                        <span
                          className={`ml-auto inline-flex items-center gap-1 text-micro font-black uppercase tracking-widest px-2 py-1 border ${
                            g.kind === "added"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-uecg-blue border-blue-100"
                          }`}
                        >
                          {g.kind === "added" && <UserPlus className="w-3 h-3" />}
                          {g.kind === "added" ? "Tutor nuevo" : "Modificado"}
                        </span>
                      </div>
                      {g.kind === "added" ? (
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 px-4 py-4">
                          {g.changes.map((c) => (
                            <div key={c.key}>
                              <dt className="text-micro font-black uppercase tracking-widest text-uecg-gray/70">{c.label}</dt>
                              <dd className="text-caption font-bold uppercase text-uecg-dark break-words">{c.to}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        g.changes.map((c) => <DiffRow key={c.key} change={c} />)
                      )}
                    </div>
                  ))}
                  <p className="px-4 pb-4 text-micro font-bold uppercase tracking-widest text-uecg-gray/70">
                    Los tutores no mencionados se conservan: aprobar no elimina a nadie.
                  </p>
                </div>
              )}

              {totalChanges === 0 && !diff.blockedReason && (
                <p className="text-center text-caption font-bold uppercase tracking-widest text-uecg-gray py-6">
                  Esta solicitud no contiene diferencias con el expediente.
                </p>
              )}

              {diff.status === "REJECTED" && diff.rejectionReason && (
                <p className="text-caption font-bold text-red-700 border border-red-200 bg-red-50 p-3">
                  Motivo de rechazo: {diff.rejectionReason}
                </p>
              )}
            </div>
          )}
        </div>

            {/* Acciones de Modales */}
            {canManage && (
              <div className="p-6 border-t border-uecg-line bg-white flex flex-col gap-4 shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-20">
                {isRejecting ? (
                  <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
                    <label htmlFor="rejectReasonInput" className="text-micro font-black uppercase tracking-widest text-red-600 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" /> Motivo de la Invalidez
                    </label>
                    <input
                      id="rejectReasonInput"
                      type="text"
                      autoFocus
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Especifique el error para el registro (Ej. CI Incorrecto)..."
                      className="uecg-field w-full font-black uppercase tracking-widest text-red-900"
                    />
                    <div className="flex gap-3 mt-2">
                      <button
                        type="button"
                        onClick={() => setIsRejecting(false)}
                        className="flex-1 py-4 font-bold uppercase tracking-widest text-caption border border-uecg-line bg-white text-uecg-gray hover:bg-gray-50 shadow-sm cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <Button variant="danger" size="lg"
                        onClick={() => rejectMutation.mutate()}
                        disabled={!rejectReason.trim() || rejectMutation.isPending} className="flex-[2]"
                      >
                        {rejectMutation.isPending ? (
                          <Spinner size="md" label="" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}{" "}
                        Confirmar Rechazo
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setIsRejecting(true)}
                      className="flex-1 py-4 font-black uppercase tracking-widest text-caption border border-red-200 text-red-600 bg-red-50 hover:bg-red-600 hover:text-white transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                    >
                      <XCircle className="w-4 h-4" /> Archivar
                    </button>
                    <Button variant="dark" size="lg"
                      onClick={() => approveMutation.mutate()}
                      disabled={approveMutation.isPending || isLoading || !diff?.canApprove} className="flex-[2]"
                    >
                      {approveMutation.isPending ? (
                        <Spinner size="md" label="" />
                      ) : (
                        <CheckCircle className="w-4 h-4" />
                      )}
                      {totalChanges > 0 ? `Aprobar ${totalChanges} ${totalChanges === 1 ? "cambio" : "cambios"}` : "Aprobar actualización"}
                    </Button>
                  </div>
                )}
              </div>
            )}
      </div>
    </DrawerShell>
  );
};
export default DiffUpdateDrawer;

