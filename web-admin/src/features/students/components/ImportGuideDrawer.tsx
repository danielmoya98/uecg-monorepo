import { HelpCircle, FileSpreadsheet, CheckCircle2, ChevronRight } from "lucide-react";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import { Button } from '@/shared/ui'

interface ImportGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ImportGuideDrawer({ isOpen, onClose }: ImportGuideDrawerProps) {
  const steps = [
    {
      num: "1",
      title: "Descargar la Plantilla Estandarizada",
      desc: "Descargue la plantilla Excel (.xlsx) desde el panel lateral izquierdo. No cambie los encabezados: el sistema lee cada columna por su nombre exacto.",
    },
    {
      num: "2",
      title: "Rellenar la Información del Curso",
      desc: "Una fila por estudiante. Son obligatorios Nombres, CI_Estudiante, CI_Tutor y Nombres_Tutor; la fecha va como AAAA-MM-DD y el género como MASCULINO o FEMENINO.",
    },
    {
      num: "3",
      title: "Seleccionar Curso y Cargar Archivo",
      desc: "Busque el curso paralelo en el listado del panel izquierdo, asigne el estado de importación y suba el archivo procesado en el dropzone de la derecha.",
    },
    {
      num: "4",
      title: "Previsualizar y Confirmar Migración",
      desc: "Inspeccione los registros detectados en la tabla interactiva de revisión y pulse 'Ejecutar Importación' para consolidar la base de datos.",
    },
  ];

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="¿Cómo funciona esto?"
      kicker="Ayuda al Usuario"
      icon={<HelpCircle className="w-5 h-5 text-white" />}
      headerVariant="dark"
      maxWidth="max-w-md"
    >
      <div className="flex flex-col h-full">
        {/* Cuerpo */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-gray-50 dark:bg-uecg-card/50 flex flex-col gap-6 custom-scrollbar">
          <div className="border border-uecg-line bg-white dark:bg-uecg-card p-5 shadow-sm flex flex-col gap-4">
            <span className="text-micro font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-1.5 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4" /> Procedimiento de Carga Masiva
            </span>
            <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest leading-relaxed">
              La migración de estudiantes por curso le permite dar de alta a toda la lista de un aula a través de hojas de cálculo de forma automática e inmediata, reduciendo a cero el tiempo de transcripción administrativa manual.
            </p>
          </div>

          {/* Listado de Pasos */}
          <div className="flex flex-col gap-4">
            {steps.map((s, i) => (
              <div key={`step-${i}`} className="bg-white dark:bg-uecg-card p-4 border border-uecg-line shadow-sm flex items-start gap-4 hover:border-uecg-blue transition-colors duration-200">
                <div className="w-8 h-8 bg-uecg-dark text-white flex items-center justify-center font-black text-sm shrink-0 shadow-sm border border-black">
                  {s.num}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-micro font-black uppercase text-uecg-dark dark:text-uecg-text tracking-tight flex items-center justify-between">
                    {s.title}
                    <ChevronRight className="w-3.5 h-3.5 text-uecg-gray" />
                  </h4>
                  <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest leading-relaxed mt-1">
                    {s.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="border border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-900/40 p-4 flex gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-green-700 dark:text-green-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-micro font-black uppercase tracking-tight text-green-700 dark:text-green-400 block">Sincronización en Vivo</span>
              <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest leading-relaxed mt-0.5">
                Una vez completado el procesamiento, los estudiantes aparecerán listos en el listado de población, con su credencial criptográfica de acceso e ingreso al colegio habilitada al instante.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="p-5 border-t border-uecg-line bg-gray-50 dark:bg-uecg-card flex shrink-0">
          <Button variant="dark" size="lg"
            onClick={onClose} className="flex-1"
          >
            Entendido, Cerrar Guía
          </Button>
        </footer>
      </div>
    </DrawerShell>
  );
}
