import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { DocumentField } from '../document-field'

function Form() {
  const [file, setFile] = useState<File | null>(null)
  return <DocumentField value={file} onChange={setFile} />
}
const choose = (file: File) => fireEvent.change(screen.getByLabelText('Elegir documento'), { target: { files: [file] } })

describe('Adjuntar un documento', () => {
  it('recuerda la regla de las fotos, adjunta y permite quitarlo', () => {
    render(<Form />)
    expect(screen.getByText(/rostro de estudiantes o familiares/)).toBeInTheDocument()
    choose(new File(['%PDF'], 'acta.pdf', { type: 'application/pdf' }))
    expect(screen.getByText('acta.pdf')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar el documento' }))
    expect(screen.queryByText('acta.pdf')).not.toBeInTheDocument()
  })

  it('no acepta otros formatos ni archivos de más de 5 MB', () => {
    render(<Form />)
    choose(new File(['x'], 'acta.docx', { type: 'application/msword' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Elige un PDF')
    const big = new File(['x'], 'grande.pdf', { type: 'application/pdf' })
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 })
    choose(big)
    expect(screen.getByRole('alert')).toHaveTextContent('más de 5 MB')
    expect(screen.queryByText('grande.pdf')).not.toBeInTheDocument()
  })
})
