import { useState } from 'react'
import { Check, MessageCircle } from 'lucide-react'
import { Button, Dialog } from '@/shared/ui'

export interface WhatsappTask {
  studentName: string
  whatsappLink: string
}

interface Props {
  tasks: WhatsappTask[]
  onClose: () => void
}

/**
 * Tutores sin la app después de un aviso en lote: WhatsApp es manual (DECISIONES_UX §1), se
 * abre uno por uno con el mensaje ya escrito y la lista recuerda cuáles se abrieron.
 */
export function WhatsappPendingDialog({ tasks, onClose }: Props) {
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const left = tasks.length - opened.size

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      size="lg"
      icon={<MessageCircle className="w-4 h-4" />}
      title="Faltan avisos por WhatsApp"
      description={
        left
          ? `${left} de ${tasks.length} tutores no tienen la app. Abre cada mensaje y envíalo desde WhatsApp.`
          : 'Abriste todos los mensajes.'
      }
      footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}
    >
      <ul className="max-h-[50vh] overflow-y-auto custom-scrollbar divide-y divide-uecg-line border border-uecg-line">
        {tasks.map((t) => {
          const done = opened.has(t.whatsappLink)
          return (
            <li key={t.whatsappLink} className="flex items-center justify-between gap-3 p-3">
              <span className="min-w-0 truncate text-xs font-bold text-uecg-text">{t.studentName}</span>
              <a
                href={t.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpened((prev) => new Set(prev).add(t.whatsappLink))}
                className={`inline-flex items-center gap-1.5 min-h-9 shrink-0 px-3 border text-micro font-black uppercase tracking-widest transition-colors ${
                  done ? 'border-uecg-line text-uecg-gray hover:text-uecg-text' : 'border-green-700 bg-green-700 text-white hover:bg-green-800'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
                {done ? 'Abierto' : 'Abrir WhatsApp'}
              </a>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
