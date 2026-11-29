import { useState, useMemo } from "react";
import { FileArchive, Layers, Users, Building } from "lucide-react";
import { toast } from "sonner";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import { ReportsService } from "../api/reports.service";
import { Spinner, Button } from '@/shared/ui'
import { logger } from '@/shared/utils/logger'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'


export interface DrawerClassroom {
  id: string;
  level: string;
  grade: string;
  section: string;
  shift: string;
}

export interface MassiveBulletinsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  academicYearId: string;
  allowedLevels: string[];
  availableClassrooms: DrawerClassroom[];
  onStartExport?: () => void;
}

export default function MassiveBulletinsDrawer({
  isOpen,
  onClose,
  academicYearId,
  allowedLevels,
  availableClassrooms,
  onStartExport,
}: MassiveBulletinsDrawerProps) {
  const [scope, setScope] = useState<"SCHOOL" | "LEVEL" | "CLASSROOM">("SCHOOL");
  const [selectedLevel, setSelectedLevel] = useState<string>("");
  const [selectedClassroom, setSelectedClassroom] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset del formulario al abrir (la app es solo cliente: no hace falta esperar «hidratación»).
  useResetOnChange([isOpen], () => {
    if (isOpen) {
      setScope("SCHOOL");
      setSelectedLevel("");
      setSelectedClassroom("");
      setIsSubmitting(false);
    }
  });

  // Escape lo maneja DrawerShell (respeta isSubmitting): un segundo listener cerraba dos veces y saltaba esa protección.

  // Filtramos los cursos para el selector si eligió "Por Curso" o "Por Nivel"
  const filteredClassrooms = useMemo(() => {
    if (!selectedLevel) return availableClassrooms;
    return availableClassrooms.filter((c) => c.level === selectedLevel);
  }, [availableClassrooms, selectedLevel]);

  // Reset del curso seleccionado si ya no pertenece al nivel elegido
  useResetOnChange([selectedLevel, selectedClassroom, availableClassrooms.map((c) => c.id)], () => {
    if (selectedLevel && selectedClassroom) {
      const exists = availableClassrooms.some(
        (c) => c.id === selectedClassroom && c.level === selectedLevel
      );
      if (!exists) setSelectedClassroom("");
    }
  });

  if (!isOpen) return null;

  const handleExport = async () => {
    if (scope === "LEVEL" && !selectedLevel) {
      toast.error("Por favor selecciona un nivel.");
      return;
    }
    if (scope === "CLASSROOM" && !selectedClassroom) {
      toast.error("Por favor selecciona un curso.");
      return;
    }

    setIsSubmitting(true);
    const toastId = toast.loading("Encolando exportación de boletines...");

    try {
      const payload: { academicYearId: string; classroomId?: string; level?: string } = {
        academicYearId,
      };

      if (scope === "CLASSROOM") {
        payload.classroomId = selectedClassroom;
      }
      if (scope === "LEVEL") {
        payload.level = selectedLevel;
      }

      await ReportsService.requestMassiveBulletins(payload);

      if (onStartExport) {
        onStartExport();
      }

      toast.success("¡Generación en proceso!", {
        id: toastId,
        description: "Te notificaremos cuando el archivo ZIP esté listo para descargar.",
      });
      onClose();
    } catch (error) {
      logger.error("Error al encolar exportación masiva:", error);
      toast.error("Hubo un error al encolar la exportación en el servidor.", { id: toastId });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Exportación Masiva"
      kicker="Boletines de notas"
      icon={<FileArchive className="w-5 h-5 text-white" />}
      headerVariant="default"
      isSubmitting={isSubmitting}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col h-full">
        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-6 custom-scrollbar bg-white">
          {/* Selector de Alcance */}
          <div className="space-y-3">
            <span className="block text-micro font-black uppercase tracking-widest text-uecg-gray">
              Alcance de Exportación
            </span>
            <div className="grid grid-cols-1 gap-2">
              {/* Botón Alcance Colegio */}
              <button
                type="button"
                onClick={() => {
                  setScope("SCHOOL");
                  setSelectedLevel("");
                  setSelectedClassroom("");
                }}
                disabled={isSubmitting}
                className={`p-4 border text-left flex items-center gap-4 transition-all focus:outline-none cursor-pointer disabled:opacity-50 ${
                  scope === "SCHOOL"
                    ? "border-uecg-blue bg-blue-50/50"
                    : "border-uecg-line bg-white hover:border-blue-200"
                }`}
              >
                <div
                  className={`p-2 ${
                    scope === "SCHOOL" ? "bg-uecg-blue text-white" : "bg-gray-100 text-uecg-gray"
                  }`}
                >
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <p
                    className={`text-sm font-black uppercase tracking-tighter ${
                      scope === "SCHOOL" ? "text-uecg-blue" : "text-uecg-dark"
                    }`}
                  >
                    Todo el Colegio
                  </p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-0.5">
                    Todos los estudiantes inscritos
                  </p>
                </div>
              </button>

              {/* Botón Alcance Nivel */}
              <button
                type="button"
                onClick={() => {
                  setScope("LEVEL");
                  setSelectedClassroom("");
                }}
                disabled={isSubmitting}
                className={`p-4 border text-left flex items-center gap-4 transition-all focus:outline-none cursor-pointer disabled:opacity-50 ${
                  scope === "LEVEL"
                    ? "border-uecg-blue bg-blue-50/50"
                    : "border-uecg-line bg-white hover:border-blue-200"
                }`}
              >
                <div
                  className={`p-2 ${
                    scope === "LEVEL" ? "bg-uecg-blue text-white" : "bg-gray-100 text-uecg-gray"
                  }`}
                >
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <p
                    className={`text-sm font-black uppercase tracking-tighter ${
                      scope === "LEVEL" ? "text-uecg-blue" : "text-uecg-dark"
                    }`}
                  >
                    Por Nivel
                  </p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-0.5">
                    Primaria o Secundaria completo
                  </p>
                </div>
              </button>

              {/* Botón Alcance Curso Específico */}
              <button
                type="button"
                onClick={() => setScope("CLASSROOM")}
                disabled={isSubmitting}
                className={`p-4 border text-left flex items-center gap-4 transition-all focus:outline-none cursor-pointer disabled:opacity-50 ${
                  scope === "CLASSROOM"
                    ? "border-uecg-blue bg-blue-50/50"
                    : "border-uecg-line bg-white hover:border-blue-200"
                }`}
              >
                <div
                  className={`p-2 ${
                    scope === "CLASSROOM" ? "bg-uecg-blue text-white" : "bg-gray-100 text-uecg-gray"
                  }`}
                >
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <p
                    className={`text-sm font-black uppercase tracking-tighter ${
                      scope === "CLASSROOM" ? "text-uecg-blue" : "text-uecg-dark"
                    }`}
                  >
                    Por Curso Específico
                  </p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-0.5">
                    Ej: Tercero A de Secundaria
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Filtros Secundarios condicionados al alcance */}
          {(scope === "LEVEL" || scope === "CLASSROOM") && (
            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="space-y-2">
                <label
                  htmlFor="level-select"
                  className="block text-micro font-black uppercase tracking-widest text-uecg-gray"
                >
                  Seleccionar Nivel
                </label>
                <select
                  id="level-select"
                  className="uecg-field w-full font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
                  value={selectedLevel}
                  onChange={(e) => {
                    setSelectedLevel(e.target.value);
                    setSelectedClassroom(""); // Resetear curso al cambiar nivel
                  }}
                  disabled={isSubmitting}
                >
                  <option value="">-- Elige un Nivel --</option>
                  {allowedLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              {scope === "CLASSROOM" && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  <label
                    htmlFor="classroom-select"
                    className="block text-micro font-black uppercase tracking-widest text-uecg-gray"
                  >
                    Seleccionar Curso
                  </label>
                  <select
                    id="classroom-select"
                    className="uecg-field w-full font-bold uppercase tracking-widest disabled:opacity-50 cursor-pointer"
                    value={selectedClassroom}
                    onChange={(e) => setSelectedClassroom(e.target.value)}
                    disabled={!selectedLevel || isSubmitting}
                  >
                    <option value="">-- Elige un Curso --</option>
                    {filteredClassrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.grade} "{c.section}" - {c.shift}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer / Botón Principal de Envío */}
        <div className="p-6 border-t border-uecg-line bg-gray-50 shrink-0">
          <Button variant="primary" size="lg"
            onClick={handleExport}
            disabled={
              isSubmitting ||
              (scope === "LEVEL" && !selectedLevel) ||
              (scope === "CLASSROOM" && !selectedClassroom)
            } className="w-full"
          >
            {isSubmitting ? (
              <Spinner size="md" label="" />
            ) : (
              <FileArchive className="w-4 h-4" />
            )}
            {isSubmitting ? "Enviando al Servidor..." : "Generar Archivo ZIP"}
          </Button>
          <p className="text-center text-micro font-bold text-uecg-gray uppercase tracking-widest mt-4 leading-relaxed">
            Este proceso se ejecutará en segundo plano. Recibirá una notificación cuando el archivo ZIP de boletines esté listo. Son documentos informativos: la libreta oficial la emite el SIE.
          </p>
        </div>
      </div>
    </DrawerShell>
  );
}

