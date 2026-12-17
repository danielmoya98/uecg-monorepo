import { EnrollmentsService } from "@/features/enrollments/api/enrollments.service";
import type { EnrollmentDetails } from "@/features/enrollments/types/enrollments.types";

/** Tope por lote: cada RUDE son 3 hojas; más de esto vuelve lento el navegador. */
export const RUDE_BATCH_MAX = 60;

/**
 * Descarga en un solo PDF el formulario RUDE de las inscripciones elegidas.
 * Pide los datos de 4 en 4 y avisa el avance con `onProgress(hechos, total)`.
 */
export async function exportRudeBatch(
  enrollmentIds: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  const ids = enrollmentIds.slice(0, RUDE_BATCH_MAX);
  const details: EnrollmentDetails[] = new Array(ids.length);
  let done = 0;
  for (let i = 0; i < ids.length; i += 4) {
    const chunk = ids.slice(i, i + 4);
    const rows = await Promise.all(chunk.map((id) => EnrollmentsService.getDetails(id)));
    rows.forEach((row, k) => {
      details[i + k] = row;
    });
    done += chunk.length;
    onProgress?.(done, ids.length);
  }

  // Igual que el RUDE individual: el generador de PDF se carga solo al usarlo.
  const { pdf } = await import("@react-pdf/renderer");
  const { RudeBatchPdfTemplate } = await import("@/features/enrollments/components/RudePdfTemplate");
  const blob = await pdf(<RudeBatchPdfTemplate items={details} />).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const now = new Date(); // fecha local (Bolivia), no UTC
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  link.download = `RUDE_${details.length}_estudiantes_${day}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return details.length;
}
