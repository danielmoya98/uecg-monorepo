import { FolderCheck } from 'lucide-react'

/** Etiqueta «Folder recibido» para listas que no tienen columna propia. */
export function FolderTag() {
  return (
    <span className="mt-1 inline-flex w-fit items-center gap-1 text-micro font-bold uppercase tracking-widest text-green-700 dark:text-green-400">
      <FolderCheck className="w-3.5 h-3.5" aria-hidden="true" /> Folder recibido
    </span>
  )
}
