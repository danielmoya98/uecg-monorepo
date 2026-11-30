import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { StudentsService } from "../api/students.service";

import type { ApiError } from '@/shared/api/api-error'
import { buildXlsx } from "@/shared/utils/xlsx-writer";
import { downloadBlob } from "@/shared/utils/download";
import { IMPORT_COLUMNS, IMPORT_EXTENSIONS, IMPORT_MAX_BYTES, type ImportResult } from "../constants/import-template";
import { apiErrorMessage } from '@/shared/api/api-error'

interface UseExcelEngineProps {
  currentYearId?: string;
  selectedClassroomId: string;
  globalStatus: string;
}

export const useExcelEngine = ({ currentYearId, selectedClassroomId, globalStatus }: UseExcelEngineProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [isPreviewDrawerOpen, setIsPreviewDrawerOpen] = useState(false);
  const [uploadResult, setUploadResult] = useState<ImportResult | null>(null);

  // 1. Validar el archivo. La revisión fila por fila la hace la API al importar y sus
  //    errores se muestran en el resultado (antes se mostraban 5 alumnos inventados).
  const handleFileUpload = (uploadedFile: File) => {
    if (!uploadedFile) return;
    const ext = uploadedFile.name.split(".").pop()?.toLowerCase() ?? "";
    if (!(IMPORT_EXTENSIONS as readonly string[]).includes(ext)) {
      return toast.error("Formato no admitido. Use la plantilla Excel (.xlsx o .xls).");
    }
    if (uploadedFile.size > IMPORT_MAX_BYTES) {
      return toast.error("El archivo supera los 5 MB permitidos.");
    }
    setFile(uploadedFile);
    setUploadResult(null);
  };

  // 2. Mutación para ejecutar la importación real en el backend
  const importMutation = useMutation({
    mutationFn: () => {
      if (!currentYearId) throw new Error("No hay una gestión académica seleccionada.");
      if (!selectedClassroomId) throw new Error("Debe seleccionar un curso de destino.");
      if (!file) throw new Error("Debe cargar un archivo de importación.");

      return StudentsService.importExcel(currentYearId, file, globalStatus, selectedClassroomId);
    },
    onSuccess: (response: Partial<ImportResult>) => {
      const result: ImportResult = {
        successCount: response.successCount ?? 0,
        errorCount: response.errorCount ?? 0,
        errors: response.errors ?? [],
        pendingRudeCount: response.pendingRudeCount ?? 0,
      };
      if (result.errorCount > 0) toast.warning(`Importación con ${result.errorCount} fila(s) rechazada(s). Revise el detalle.`);
      else toast.success("¡Importación de estudiantes completada!");
      setUploadResult(result);
      setIsPreviewDrawerOpen(false);
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, "Ocurrió un error al procesar el archivo Excel");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    },
  });

  const executeImport = () => {
    importMutation.mutate();
  };

  // 3. Plantilla .xlsx con los encabezados EXACTOS que lee la API (la anterior era un .csv,
  //    formato que la API rechaza, con nombres de columna distintos y sin datos del tutor).
  const downloadTemplate = () => {
    const blob = buildXlsx(
      [IMPORT_COLUMNS.map((c) => c.key), IMPORT_COLUMNS.map((c) => c.example)],
      { sheetName: "Estudiantes", widths: IMPORT_COLUMNS.map((c) => Math.max(14, c.key.length + 4)) },
    );
    downloadBlob(blob, "plantilla_importacion_estudiantes.xlsx");
    toast.success("Plantilla descargada. Complete una fila por estudiante sin cambiar los encabezados.");
  };

  const resetUpload = () => {
    setFile(null);
    setUploadResult(null);
    setIsPreviewDrawerOpen(false);
  };

  return {
    file,
    isPreviewDrawerOpen,
    setIsPreviewDrawerOpen,
    isUploading: importMutation.isPending,
    uploadResult,
    handleFileUpload,
    executeImport,
    downloadTemplate,
    resetUpload,
  };
};
