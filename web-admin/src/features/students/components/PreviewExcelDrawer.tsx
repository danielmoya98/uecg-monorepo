import { FileCheck2, AlertTriangle, Play, FileSpreadsheet, CheckCircle2, Circle } from "lucide-react";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import { Button, Badge } from '@/shared/ui'
import { IMPORT_COLUMNS } from "../constants/import-template";

interface PreviewExcelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  file: File | null;
  /** Curso destino legible, para confirmar a dónde se inscribe. */
  classroomLabel?: string;
  isUploading: boolean;
  onConfirm: () => void;
  selectedClassroomId: string;
}

const formatBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Confirmación previa a la importación. El navegador no lee el contenido del Excel: la API
 * valida cada fila al importar y devuelve qué filas se rechazaron y por qué.
 */
export default function PreviewExcelDrawer({
  isOpen,
  onClose,
  file,
  classroomLabel,
  isUploading,
  onConfirm,
  selectedClassroomId,
}: PreviewExcelDrawerProps) {
  const isBlockActive = !selectedClassroomId;

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Confirmar importación"
      kicker="Revisión previa"
      icon={<FileCheck2 className="w-5 h-5 text-white" />}
      headerVariant="dark"
      isSubmitting={isUploading}
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col h-full">
        <div className="flex-1 p-6 overflow-y-auto bg-uecg-surface flex flex-col gap-5 relative">
          {isBlockActive ? (
            <div className="flex flex-col items-center justify-center text-center p-8 bg-uecg-card border border-uecg-line">
              <AlertTriangle className="w-8 h-8 text-uecg-warning mb-4" aria-hidden="true" />
              <h3 className="text-sm font-black uppercase tracking-widest text-uecg-text mb-2">Falta el curso destino</h3>
              <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest leading-relaxed mb-6 max-w-[300px]">
                Seleccione el curso paralelo en el panel izquierdo antes de importar.
              </p>
              <Button variant="dark" size="lg" onClick={onClose}>
                Volver a configurar
              </Button>
            </div>
          ) : (
            <>
              {/* Archivo y destino */}
              <div className="bg-uecg-card border border-uecg-line p-4 flex items-start gap-4">
                <span className="w-11 h-11 shrink-0 inline-flex items-center justify-center bg-uecg-success-soft text-uecg-success" aria-hidden="true">
                  <FileSpreadsheet className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black uppercase text-uecg-text truncate" title={file?.name}>
                    {file?.name ?? "Sin archivo"}
                  </p>
                  <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-0.5">
                    {file ? formatBytes(file.size) : "—"}
                  </p>
                  {classroomLabel && (
                    <p className="text-micro font-black uppercase tracking-widest text-uecg-blue mt-2">Destino: {classroomLabel}</p>
                  )}
                </div>
              </div>

              {/* Columnas esperadas */}
              <div className="bg-uecg-card border border-uecg-line">
                <div className="px-4 py-3 border-b border-uecg-line flex items-center justify-between">
                  <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">Columnas que se leen de la primera hoja</span>
                </div>
                <ul className="divide-y divide-uecg-line">
                  {IMPORT_COLUMNS.map((c) => (
                    <li key={c.key} className="px-4 py-2.5 flex items-center gap-3">
                      {c.required ? (
                        <CheckCircle2 className="w-4 h-4 text-uecg-blue shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle className="w-4 h-4 text-uecg-gray/60 shrink-0" aria-hidden="true" />
                      )}
                      <code className="text-caption tabular-nums font-bold text-uecg-text">{c.key}</code>
                      <span className="text-micro font-bold uppercase tracking-wider text-uecg-gray truncate flex-1">
                        {c.label}
                        {c.hint ? ` · ${c.hint}` : ""}
                      </span>
                      {c.required && <Badge tone="brand">Obligatoria</Badge>}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray leading-relaxed">
                El servidor valida cada fila al importar. Las filas con datos faltantes se rechazan y se listan en el
                resultado con su número de fila; el resto se inscribe en el curso destino.
              </p>
            </>
          )}
        </div>

        <footer className="p-5 border-t border-uecg-line bg-uecg-card flex gap-3 shrink-0">
          <Button variant="secondary" size="lg" onClick={onClose} disabled={isUploading} className="flex-1">
            Cancelar
          </Button>
          <Button
            variant="primary"
            size="lg"
            onClick={onConfirm}
            disabled={isBlockActive || !file}
            loading={isUploading}
            loadingText="Importando…"
            leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
            className="flex-[2]"
          >
            Ejecutar importación
          </Button>
        </footer>
      </div>
    </DrawerShell>
  );
}
