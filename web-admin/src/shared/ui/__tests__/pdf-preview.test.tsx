import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import libreta from '@/features/reports/components/BolivianLibreta.tsx?raw'
import credential from '@/features/users/components/credential-template.tsx?raw'
import setupCredential from '@/features/institutions/components/setup-wizard/setup-credential-template.tsx?raw'
import { previewPdf, usePdfPreview, generatedLine, fileNameFromDisposition } from '@/shared/lib/pdf-preview'
import { PdfPreviewDialog } from '@/shared/ui/pdf-preview-dialog'

describe('visor previo de PDF', () => {
  beforeEach(() => {
    act(() => usePdfPreview.getState().close())
    URL.createObjectURL = vi.fn(() => 'blob:uecg/1')
    URL.revokeObjectURL = vi.fn()
  })

  it('abre el PDF en el visor sin descargarlo y libera la URL al cerrar', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click')
    render(<PdfPreviewDialog />)
    act(() => previewPdf(new Blob(['%PDF'], { type: 'application/pdf' }), 'Boletin_Notas_Ana.pdf', 'Boletín de notas · Ana'))
    expect(screen.getByRole('dialog', { name: 'Boletín de notas · Ana' })).toBeInTheDocument()
    expect(screen.getByTestId('pdf-preview-frame')).toHaveAttribute('src', 'blob:uecg/1')
    expect(click).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar visor' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:uecg/1')
    click.mockRestore()
  })

  it('Descargar es opcional y usa el nombre de archivo', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<PdfPreviewDialog />)
    act(() => previewPdf(new Blob(['%PDF']), 'Sabana_trimestral.pdf'))
    fireEvent.click(screen.getByRole('button', { name: /Descargar/ }))
    expect(click).toHaveBeenCalledTimes(1)
    click.mockRestore()
  })

  it('arma la línea de fecha y lee el nombre de la API', () => {
    expect(generatedLine(new Date(2026, 11, 17, 10, 32))).toBe('Generado por el sistema UECG el 17/12/2026 a las 10:32')
    expect(fileNameFromDisposition('attachment; filename="Planilla_5A.pdf"', 'x.pdf')).toBe('Planilla_5A.pdf')
    expect(fileNameFromDisposition(undefined, 'x.pdf')).toBe('x.pdf')
  })

  it('ninguna plantilla de reporte dice «oficial», «informativo» ni «borrador»', () => {
    // La sábana (plantilla de la API) se revisa en api/src/reports/__tests__.
    const files = { libreta, credential, setupCredential }
    for (const [name, raw] of Object.entries(files)) {
      // Los comentarios del código no cuentan: solo lo que puede salir impreso.
      const src = raw.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      expect(src.length, name).toBeGreaterThan(100)
      expect(src, name).not.toMatch(/DOCUMENTO OFICIAL|Documento Oficial|INFORMATIVO|informativo|BORRADOR|SIN VALOR OFICIAL|Emisión Oficial/)
    }
  })
})
