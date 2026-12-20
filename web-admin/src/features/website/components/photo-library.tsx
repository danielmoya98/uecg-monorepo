import { useId, useRef, useState } from 'react'
import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { Button, confirm } from '@/shared/ui'
import { photoUrl } from '../api/website.service'
import { useDeleteWebsitePhoto, useUploadWebsitePhoto } from '../hooks/use-website'
import { photoUses } from '../lib/photo-uses'
import type { UploadedPhoto, WebsiteAdmin } from '../types/website.types'
import { inputClass, labelClass } from './list-editor'

/** El mismo límite que la API. */
const MAX_BYTES = 5 * 1024 * 1024

/** Fotos del colegio: subir, ver y eliminar. Lo que se sube queda en el catálogo de todas las secciones. */
export function PhotoLibrary({ admin }: { admin: WebsiteAdmin }) {
  const { uploadedPhotos, limits } = admin
  const full = uploadedPhotos.length >= limits.uploadedPhotos
  return (
    <section aria-labelledby="photo-library-title">
      <h2 id="photo-library-title" className="mb-3 text-caption font-black uppercase tracking-widest text-uecg-text">
        Fotos del colegio <span className="text-uecg-gray">· {uploadedPhotos.length} de {limits.uploadedPhotos}</span>
      </h2>
      {full ? (
        <p className="text-caption font-bold text-uecg-gray">Llegaste al máximo. Elimina alguna que no uses para subir otra.</p>
      ) : (
        <UploadForm />
      )}
      {uploadedPhotos.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {uploadedPhotos.map((p) => (
            <PhotoTile key={p.id} photo={p} admin={admin} />
          ))}
        </ul>
      )}
    </section>
  )
}

function UploadForm() {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [label, setLabel] = useState('')
  const [noFaces, setNoFaces] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const upload = useUploadWebsitePhoto()

  const pick = (next: File | undefined) => {
    if (!next) return
    const tooBig = next.size > MAX_BYTES
    setError(tooBig ? 'La foto pesa más de 5 MB. Elige una más liviana.' : null)
    setFile(tooBig ? null : next)
    // Cada foto se revisa por separado.
    setNoFaces(false)
  }
  const clear = () => {
    setFile(null)
    setLabel('')
    setNoFaces(false)
    if (input.current) input.current.value = ''
  }

  return (
    <form
      className="grid grid-cols-1 gap-4 border border-uecg-line bg-uecg-card p-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (file) upload.mutate({ file, label: label.trim() }, { onSuccess: clear })
      }}
    >
      <div>
        <span className={labelClass}>Archivo</span>
        <input
          ref={input} id={`${id}-file`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
          aria-label="Elegir foto" onChange={(e) => pick(e.target.files?.[0])}
        />
        <Button type="button" variant="secondary" leftIcon={<ImagePlus className="h-4 w-4" />} onClick={() => input.current?.click()}>
          {file ? 'Cambiar foto' : 'Elegir foto'}
        </Button>
        <p className="mt-2 truncate text-caption text-uecg-gray">{file ? file.name : 'JPG, PNG o WebP, hasta 5 MB.'}</p>
      </div>
      <div>
        <label htmlFor={`${id}-label`} className={labelClass}>Qué se ve en la foto</label>
        <input id={`${id}-label`} value={label} maxLength={60} placeholder="Ej. Fachada principal" onChange={(e) => setLabel(e.target.value)} className={inputClass} />
      </div>
      <label className="flex items-start gap-3 text-caption leading-relaxed text-uecg-text md:col-span-2">
        <input type="checkbox" checked={noFaces} onChange={(e) => setNoFaces(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-uecg-blue" />
        <span>
          <b>No se reconoce el rostro de ningún estudiante, madre, padre o tutor.</b> La foto será pública. La ley protege la imagen
          de niñas, niños y adolescentes: usa fachadas, patios, aulas o tomas de lejos y de espaldas.
        </span>
      </label>
      {error && <p role="alert" className="text-caption font-bold text-uecg-danger md:col-span-2">{error}</p>}
      <Button type="submit" variant="primary" leftIcon={<Upload className="h-4 w-4" />} loading={upload.isPending} disabled={!file || !label.trim() || !noFaces} className="self-start justify-self-start">
        Subir foto
      </Button>
    </form>
  )
}

function PhotoTile({ photo, admin }: { photo: UploadedPhoto; admin: WebsiteAdmin }) {
  const remove = useDeleteWebsitePhoto()
  const uses = photoUses(photo.id, admin)
  const handleRemove = async () => {
    const ok = await confirm({
      title: `¿Eliminar la foto «${photo.label}»?`,
      consequences: [
        uses.length ? `Se quita de: ${uses.join(', ')}.` : 'Ninguna sección la usa.',
        'Se borra del servidor y no se puede recuperar.',
      ],
      confirmLabel: 'Eliminar foto',
      tone: 'danger',
    })
    if (ok) remove.mutate(photo.id)
  }
  return (
    <li className="flex flex-col border border-uecg-line bg-uecg-card">
      <img src={photoUrl(photo.id)} alt={photo.label} width={photo.width} height={photo.height} loading="lazy" className="aspect-[4/3] w-full bg-uecg-line object-cover" />
      <div className="flex flex-1 items-start justify-between gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-caption font-bold text-uecg-text" title={photo.label}>{photo.label}</p>
          <p className="text-caption text-uecg-gray">{uses.length ? `En uso: ${uses.join(', ')}` : 'Sin usar'}</p>
        </div>
        <Button size="icon" variant="danger-outline" aria-label={`Eliminar foto ${photo.label}`} loading={remove.isPending} onClick={handleRemove}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </li>
  )
}
