import { useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import { Dialog } from './dialog'
import { Button } from './button'

interface BaseOptions {
  /** Nombrar el registro: «¿Retirar a Juan Pérez de 3.º B?», no «¿Está seguro?». */
  title: ReactNode
  description?: ReactNode
  /** Lo que pasará al confirmar, una línea por efecto («Se avisará a 2 tutores»). */
  consequences?: ReactNode[]
  /**
   * Texto que hay que escribir para habilitar el botón (acciones críticas: cerrar o
   * eliminar una gestión, eliminar un rol). Se compara sin distinguir mayúsculas.
   */
  typeToConfirm?: string
  /** Verbo exacto de la acción («Retirar estudiante»), nunca «Aceptar». */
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
  const [typed, setTyped] = useState('')
  const typedOk = !o.typeToConfirm || matchesConfirmText(typed, o.typeToConfirm)
  const canConfirm = (!p?.required || value.trim().length > 0) && typedOk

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
            autoFocus={!isPrompt && !o.typeToConfirm}
            data-testid="confirm-accept"
          >
            {o.confirmLabel ?? (danger ? 'Sí, continuar' : 'Aceptar')}
          </Button>
        </>
      }
    >
      {o.consequences && o.consequences.length > 0 && (
        <ConsequenceList items={o.consequences} danger={danger} />
      )}
      {o.typeToConfirm && (
        <TypeToConfirmInput
          expected={o.typeToConfirm}
          value={typed}
          onChange={setTyped}
          onEnter={() => canConfirm && finish(true)}
          autoFocus={!isPrompt}
        />
      )}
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

/** Compara lo escrito con el texto pedido, sin distinguir mayúsculas ni espacios de más. */
// eslint-disable-next-line react-refresh/only-export-components
export function matchesConfirmText(typed: string, expected: string): boolean {
  const norm = (t: string) => t.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')
  return norm(typed) === norm(expected)
}

/** Lista de efectos de una acción: «Qué va a pasar». */
export function ConsequenceList({ items, danger = false }: { items: ReactNode[]; danger?: boolean }) {
  return (
    <div className="mb-3">
      <p className="mb-1.5 text-micro font-black uppercase tracking-widest text-uecg-gray">Qué va a pasar</p>
      <ul className="flex flex-col gap-1">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm text-uecg-text leading-snug">
            <span aria-hidden="true" className={danger ? 'text-rose-600' : 'text-uecg-blue'}>
              •
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Campo «Escribe X para confirmar» de las acciones críticas. Sirve también fuera del
 * diálogo (drawers de eliminar gestión o rol) junto con `matchesConfirmText`.
 */
export function TypeToConfirmInput({
  expected,
  value,
  onChange,
  onEnter,
  autoFocus,
}: {
  expected: string
  value: string
  onChange: (v: string) => void
  onEnter?: () => void
  autoFocus?: boolean
}) {
  const ok = matchesConfirmText(value, expected)
  return (
    <label className="block">
      <span className="block mb-1.5 text-micro font-black uppercase tracking-widest text-uecg-gray">
        Para confirmar, escribe <span className="text-uecg-text normal-case tracking-normal">«{expected}»</span>
      </span>
      <input
        autoFocus={autoFocus}
        value={value}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={value.length > 0 && !ok}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
        data-testid="confirm-type"
        className="w-full h-10 border border-uecg-line bg-uecg-card px-3 text-sm text-uecg-text placeholder:text-uecg-gray focus:border-uecg-blue focus:outline-none aria-[invalid=true]:border-rose-500"
      />
    </label>
  )
}
