import { CloudOff, History, Save } from 'lucide-react'
import { Button } from './button'

const when = (savedAt: number) => {
  const date = new Date(savedAt)
  const time = date.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hour12: false })
  if (date.toDateString() === new Date().toDateString()) return `hoy a las ${time}`
  return `el ${date.toLocaleDateString('es-BO', { day: 'numeric', month: 'long' })} a las ${time}`
}

interface DraftPromptProps {
  savedAt: number
  /** Qué quedó a medias: «la ficha de Juan Pérez». */
  what: string
  step: { number: number; title: string }
  onResume: () => void
  onDiscard: () => void
}

/** Al abrir un formulario con un borrador: continuar o empezar de nuevo. */
export function DraftPrompt({ savedAt, what, step, onResume, onDiscard }: DraftPromptProps) {
  return (
    <section
      aria-labelledby="draft-title"
      className="flex flex-col items-start gap-4 border border-uecg-line bg-uecg-card p-6 shadow-sm sm:p-8"
    >
      <History className="h-7 w-7 text-uecg-blue" aria-hidden />
      <div>
        <h2 id="draft-title" className="text-lg font-black text-uecg-text">
          Dejaste {what} sin terminar
        </h2>
        <p className="mt-1 text-caption text-uecg-secondary">
          Se guardó {when(savedAt)}, en el paso {step.number}: {step.title}. El borrador está solo en este navegador.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={onResume}>
          Continuar donde quedé
        </Button>
        <Button variant="secondary" onClick={onDiscard}>
          Borrar y empezar de nuevo
        </Button>
      </div>
    </section>
  )
}

/** «Borrador guardado hoy a las 10:32», junto a los botones del formulario. */
export function DraftStatus({ savedAt, dirty }: { savedAt: number | null; dirty: boolean }) {
  if (!dirty) return null
  const Icon = savedAt ? Save : CloudOff
  return (
    <p className="flex items-center gap-1.5 text-micro text-uecg-gray">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {savedAt ? `Borrador guardado ${when(savedAt)}` : 'Borrador sin guardar'}
    </p>
  )
}
