import { useRef, useState } from 'react'
import { Paperclip, X } from 'lucide-react'
import { Button } from './button'
import { IconButton } from './icon-button'

/** Igual que en la API. */
const MAX_BYTES = 5 * 1024 * 1024
const ACCEPT = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

/** Campo opcional para adjuntar un documento: PDF o foto del papel. */
export function DocumentField({ value, onChange, disabled }: { value: File | null; onChange: (file: File | null) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  const pick = (file?: File) => {
    // Permite volver a elegir el mismo archivo.
    if (input.current) input.current.value = ''
    if (!file) return
    const problem = !ACCEPT.includes(file.type)
      ? 'Elige un PDF o una foto en JPG, PNG o WebP.'
      : file.size > MAX_BYTES
        ? 'El archivo no puede pesar más de 5 MB.'
        : ''
    setError(problem)
    if (!problem) onChange(file)
  }

  return (
    <div className="min-w-0">
      <input ref={input} type="file" accept={ACCEPT.join(',')} className="sr-only" tabIndex={-1} aria-label="Elegir documento" onChange={(e) => pick(e.target.files?.[0])} />
      <div className="flex items-center gap-2">
        <Button type="button" variant="secondary" size="sm" className="shrink-0" disabled={disabled} onClick={() => input.current?.click()}>
          <Paperclip className="h-3.5 w-3.5" /> {value ? 'Cambiar documento' : 'Adjuntar documento'}
        </Button>
        {value && (
          <>
            <span className="min-w-0 truncate text-caption text-uecg-text">{value.name}</span>
            <IconButton label="Quitar el documento" disabled={disabled} onClick={() => onChange(null)}>
              <X className="h-4 w-4" />
            </IconButton>
          </>
        )}
      </div>
      <p className={`mt-1.5 text-caption ${error ? 'font-bold text-uecg-danger' : 'text-uecg-gray'}`} role={error ? 'alert' : undefined}>
        {error || 'PDF o foto del papel, hasta 5 MB. No subas fotos donde se vea el rostro de estudiantes o familiares.'}
      </p>
    </div>
  )
}
