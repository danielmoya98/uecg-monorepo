import { useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import { Dialog } from './dialog'
import { Button } from './button'

interface BaseOptions {
  title: ReactNode
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` para acciones irreversibles (eliminar, rechazar, anular). */
  tone?: 'default' | 'danger'
}

export type ConfirmOptions = BaseOptions

export interface PromptOptions extends BaseOptions {
  label?: string
  placeholder?: string
  defaultValue?: string
  /** Exige texto para confirmar. */
  required?: boolean
  maxLength?: number
  multiline?: boolean
}

type Request =
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: 'prompt'; options: PromptOptions; resolve: (v: string | null) => void }

const useDialogQueue = create<{
  current: Request | null
  queue: Request[]
  /** Aumenta con cada diálogo mostrado (key del componente). */
  seq: number
  push: (r: Request) => void
  next: () => void
}>((set) => ({
  current: null,
  queue: [],
  seq: 0,
  push: (r) => set((s) => (s.current ? { queue: [...s.queue, r] } : { current: r, seq: s.seq + 1 })),
  next: () => set((s) => ({ current: s.queue[0] ?? null, queue: s.queue.slice(1), seq: s.seq + 1 })),
}))

/**
 * Reemplazo de `window.confirm`: `if (!(await confirm({ title: '¿Eliminar?' }))) return`.
 * Resuelve `true` al confirmar y `false` al cancelar o cerrar.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => useDialogQueue.getState().push({ kind: 'confirm', options, resolve }))
}

/**
 * Reemplazo de `window.prompt`: resuelve el texto escrito (recortado) o `null` si se cancela.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function prompt(options: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => useDialogQueue.getState().push({ kind: 'prompt', options, resolve }))
}

/** Se monta una vez en la raíz de la app. */
export function ConfirmDialogHost() {
  const current = useDialogQueue((s) => s.current)
  const next = useDialogQueue((s) => s.next)
  const seq = useDialogQueue((s) => s.seq)
  if (!current) return null
  // `key` nuevo por solicitud: el estado del diálogo nace de sus propias opciones.
  return <RequestDialog key={seq} request={current} onDone={next} />
}

function RequestDialog({ request: current, onDone: next }: { request: Request; onDone: () => void }) {
  const [open, setOpen] = useState(true)
  const [value, setValue] = useState(current.kind === 'prompt' ? (current.options.defaultValue ?? '') : '')
  const settled = useRef(false)

  const o = current.options
  const isPrompt = current.kind === 'prompt'
  const p = isPrompt ? (o as PromptOptions) : null
  const danger = o.tone === 'danger'
  const canConfirm = !p?.required || value.trim().length > 0

  const finish = (accepted: boolean) => {
    if (settled.current) return
    settled.current = true
    if (current.kind === 'confirm') current.resolve(accepted)
    else current.resolve(accepted ? value.trim() : null)
    setOpen(false)
    // Deja terminar la animación de salida antes de mostrar el siguiente.
    window.setTimeout(next, 160)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && finish(false)}
      role={isPrompt ? 'dialog' : 'alertdialog'}
      tone={danger ? 'danger' : 'default'}
      size="sm"
      icon={danger ? <AlertTriangle className="w-4 h-4" /> : <HelpCircle className="w-4 h-4" />}
      title={o.title}
      description={o.description}
      footer={
        <>
          <Button variant="ghost" onClick={() => finish(false)}>
            {o.cancelLabel ?? 'Cancelar'}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => finish(true)}
            disabled={!canConfirm}
            autoFocus={!isPrompt}
            data-testid="confirm-accept"
          >
            {o.confirmLabel ?? (danger ? 'Sí, continuar' : 'Aceptar')}
          </Button>
        </>
      }
    >
      {p && (
        <label className="block">
          {p.label && (
            <span className="block mb-1.5 text-micro font-black uppercase tracking-widest text-uecg-gray">{p.label}</span>
          )}
          {p.multiline ? (
            <textarea
              autoFocus
              rows={3}
              value={value}
              maxLength={p.maxLength}
              placeholder={p.placeholder}
              onChange={(e) => setValue(e.target.value)}
              className="w-full border border-uecg-line bg-uecg-card px-3 py-2 text-sm text-uecg-text placeholder:text-uecg-gray focus:border-uecg-blue focus:outline-none resize-none"
            />
          ) : (
            <input
              autoFocus
              value={value}
              maxLength={p.maxLength}
              placeholder={p.placeholder}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && canConfirm && finish(true)}
              className="w-full h-10 border border-uecg-line bg-uecg-card px-3 text-sm text-uecg-text placeholder:text-uecg-gray focus:border-uecg-blue focus:outline-none"
            />
          )}
          {p.maxLength && (
            <span className="block mt-1 text-right text-micro text-uecg-gray">
              {value.length}/{p.maxLength}
            </span>
          )}
        </label>
      )}
    </Dialog>
  )
}
