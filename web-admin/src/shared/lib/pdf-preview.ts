import { create } from 'zustand'

/**
 * Visor previo de PDF (IDEAS_FUTURAS §13): ningún reporte se descarga solo.
 * Quien genera un PDF llama a `previewPdf`; el visor (montado una vez en la app)
 * lo muestra y la descarga queda opcional.
 */
interface PdfPreviewState {
  file: { blob: Blob; fileName: string; title: string } | null
  open: (blob: Blob, fileName: string, title?: string) => void
  close: () => void
}

export const usePdfPreview = create<PdfPreviewState>((set) => ({
  file: null,
  open: (blob, fileName, title) =>
    set({ file: { blob, fileName, title: title ?? fileName.replace(/\.pdf$/i, '').replace(/_/g, ' ') } }),
  close: () => set({ file: null }),
}))

/** Abre el visor con un PDF generado en el navegador o traído de la API. */
export function previewPdf(blob: Blob, fileName: string, title?: string) {
  const pdf = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' })
  usePdfPreview.getState().open(pdf, fileName, title)
}

/** Nombre de archivo del encabezado `Content-Disposition` de la API, o el de respaldo. */
export function fileNameFromDisposition(disposition: unknown, fallback: string) {
  const match = /filename="?([^";]+)"?/i.exec(typeof disposition === 'string' ? disposition : '')
  return match?.[1] ?? fallback
}

/** Línea neutra de pie de los reportes (IDEAS §13): «Generado por el sistema UECG el 17/12/2026 a las 10:32». */
export function generatedLine(now: Date = new Date()): string {
  const dd = String(now.getDate()).padStart(2, '0')
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const mi = String(now.getMinutes()).padStart(2, '0')
  return `Generado por el sistema UECG el ${dd}/${mm}/${now.getFullYear()} a las ${hh}:${mi}`
}
