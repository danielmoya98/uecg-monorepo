import { useEffect, useMemo, useRef } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { Download, ExternalLink, FileText, Printer, X } from 'lucide-react'
import { usePdfPreview } from '../lib/pdf-preview'
import { downloadBlob } from '../utils/download'
import { Button } from './button'

/**
 * Visor previo de reportes (IDEAS_FUTURAS §13). Usa el visor de PDF del navegador
 * (iframe con la URL del archivo): sin librerías extra. Descargar e Imprimir son
 * opcionales; al cerrar se libera la URL del archivo.
 */
export function PdfPreviewDialog() {
  const file = usePdfPreview((s) => s.file)
  const close = usePdfPreview((s) => s.close)
  const frameRef = useRef<HTMLIFrameElement>(null)

  const url = useMemo(() => (file ? URL.createObjectURL(file.blob) : null), [file])
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  const print = () => {
    try {
      frameRef.current?.contentWindow?.focus()
      frameRef.current?.contentWindow?.print()
    } catch {
      // Algún navegador no deja imprimir el visor embebido: se abre en otra pestaña.
      if (url) window.open(url, '_blank', 'noopener')
    }
  }

  return (
    <RadixDialog.Root open={!!file} onOpenChange={(o) => !o && close()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-[10200] bg-uecg-overlay backdrop-blur-[2px] animate-[uecg-fade-in_150ms_ease-out]" />
        <RadixDialog.Content
          aria-describedby={undefined}
          className="fixed inset-2 sm:inset-6 z-[10201] flex flex-col bg-uecg-card border border-uecg-line shadow-uecg outline-none animate-[uecg-fade-in_150ms_ease-out]"
        >
          <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-uecg-line">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 shrink-0 text-uecg-blue" aria-hidden="true" />
              <RadixDialog.Title className="text-caption font-black uppercase tracking-widest text-uecg-text truncate">
                {file?.title}
              </RadixDialog.Title>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={print}>
                <Printer className="w-4 h-4" aria-hidden="true" /> Imprimir
              </Button>
              <Button variant="primary" size="sm" onClick={() => file && downloadBlob(file.blob, file.fileName)}>
                <Download className="w-4 h-4" aria-hidden="true" /> Descargar
              </Button>
              <RadixDialog.Close asChild>
                <Button variant="ghost" size="sm" aria-label="Cerrar visor">
                  <X className="w-4 h-4" aria-hidden="true" />
                </Button>
              </RadixDialog.Close>
            </div>
          </header>
          {url && (
            <iframe
              ref={frameRef}
              src={url}
              title={file?.title ?? 'Vista previa del PDF'}
              data-testid="pdf-preview-frame"
              className="flex-1 w-full bg-uecg-surface"
            />
          )}
          {url && (
            <p className="px-4 py-2 border-t border-uecg-line text-micro text-uecg-gray">
              ¿No se ve el documento?{' '}
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-uecg-blue font-bold hover:underline">
                Abrirlo en otra pestaña <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </p>
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
