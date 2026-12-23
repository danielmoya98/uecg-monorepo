import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Dialog, Skeleton, SwissEmptyState, SwissTextarea } from '@/shared/ui'
import { apiErrorMessage } from '@/shared/api/api-error'
import { WhatsappMessagesService } from '../api/whatsapp-messages.service'
import { whatsappLink } from '../lib'
import type { WhatsappDrafts, WhatsappTarget } from '../types/whatsapp-messages.types'

/** Mensaje de WhatsApp ya escrito: se revisa aquí y lo envía la persona desde su WhatsApp. */
export function WhatsappDialog({ target, onClose }: { target: WhatsappTarget | null; onClose: () => void }) {
  return (
    <Dialog
      open={!!target}
      onOpenChange={(open) => !open && onClose()}
      size="lg"
      icon={<MessageCircle className="w-4 h-4" />}
      title="Escribir por WhatsApp"
      description={target ? `A los tutores de ${target.studentName}. Revisa el mensaje y envíalo desde tu WhatsApp.` : undefined}
    >
      {target && <Loader key={`${target.studentId}${target.citationId ?? ''}${target.meetingId ?? ''}`} target={target} />}
    </Dialog>
  )
}

function Loader({ target }: { target: WhatsappTarget }) {
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['whatsapp-drafts', target.studentId, target.citationId, target.meetingId],
    queryFn: () => WhatsappMessagesService.drafts(target),
    // Siempre con los datos de ahora: una falta justificada hace un minuto ya no debe salir.
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  if (isError)
    return (
      <SwissEmptyState
        variant="error"
        description={apiErrorMessage(error, 'No se pudo preparar el mensaje.')}
        action={{ label: 'Reintentar', onClick: () => void refetch() }}
      />
    )
  if (!data) return <Skeleton className="h-72" />
  if (data.guardians.length === 0)
    return <SwissEmptyState title="Sin tutores registrados" description="Vincula un tutor al estudiante para poder escribirle." />
  return <Composer data={data} target={target} />
}

const choice = (active: boolean) =>
  `cursor-pointer border px-3 py-2 text-left transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-uecg-blue ${
    active ? 'border-uecg-blue bg-uecg-surface-tint' : 'border-uecg-line hover:bg-uecg-surface'
  }`

function Composer({ data, target }: { data: WhatsappDrafts; target: WhatsappTarget }) {
  const { guardians, messages } = data
  const [guardianId, setGuardianId] = useState(
    () => (guardians.find((g) => g.id === target.guardianId) ?? guardians.find((g) => g.whatsapp) ?? guardians[0]).id,
  )
  const [kind, setKind] = useState(() => (messages.find((m) => m.kind === target.kind && m.text) ?? messages.find((m) => m.kind === 'FREE') ?? messages[0]).kind)
  const guardian = guardians.find((g) => g.id === guardianId)!
  const textFor = (k: string, tutor: string) => (messages.find((m) => m.kind === k)?.text ?? '').replaceAll('{tutor}', tutor)
  const [text, setText] = useState(() => textFor(kind, guardian.fullName))

  /** Cambia el nombre sin perder lo que ya se corrigió. */
  const pickGuardian = (id: string) => {
    const next = guardians.find((g) => g.id === id)!
    setText((t) => t.replaceAll(guardian.fullName, next.fullName))
    setGuardianId(id)
  }
  const pickKind = (next: string) => {
    setKind(next)
    setText(textFor(next, guardian.fullName))
  }
  const copy = () =>
    navigator.clipboard.writeText(text.trim()).then(
      () => toast.success('Mensaje copiado'),
      () => toast.error('No se pudo copiar el mensaje'),
    )

  const unavailable = messages.filter((m) => m.missing)
  const wanted = messages.find((m) => m.kind === target.kind)
  const empty = !text.trim()

  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="label-swiss">Para</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {guardians.map((g) => (
            <label key={g.id} className={choice(g.id === guardianId)}>
              <input type="radio" name="wa-guardian" className="sr-only" checked={g.id === guardianId} onChange={() => pickGuardian(g.id)} />
              <span className="block break-words text-xs font-bold text-uecg-text">{g.fullName}</span>
              <span className={`block text-caption ${g.whatsapp ? 'text-uecg-gray' : 'text-uecg-warning'}`}>
                {g.relationship.charAt(0) + g.relationship.slice(1).toLowerCase()} · {g.whatsapp ? g.phone : g.phone ? `${g.phone} no sirve para WhatsApp` : 'sin celular'}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-swiss">Mensaje</legend>
        <div className="flex flex-wrap gap-2">
          {messages.map((m) =>
            m.missing ? null : (
              <label key={m.kind} className={`${choice(m.kind === kind)} text-xs font-bold text-uecg-text`}>
                <input type="radio" name="wa-kind" className="sr-only" checked={m.kind === kind} onChange={() => pickKind(m.kind)} />
                {m.label}
              </label>
            ),
          )}
        </div>
        {wanted?.missing ? (
          <p className="mt-2 text-caption text-uecg-warning">{wanted.missing}</p>
        ) : (
          unavailable.length > 0 && (
            <ul className="mt-2 text-caption text-uecg-gray">
              {unavailable.map((m) => (
                <li key={m.kind}>
                  {m.label}: {m.missing}
                </li>
              ))}
            </ul>
          )
        )}
      </fieldset>

      <SwissTextarea aria-label="Texto del mensaje" rows={7} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} />

      {!guardian.whatsapp && (
        <p className="text-caption text-uecg-warning">
          {guardian.fullName} no tiene un celular válido. Corrígelo en la ficha del estudiante; mientras tanto puedes copiar el mensaje.
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" disabled={empty} onClick={() => void copy()}>
          <Copy className="w-4 h-4" /> Copiar
        </Button>
        <Button
          disabled={empty || !guardian.whatsapp}
          onClick={() => window.open(whatsappLink(guardian.whatsapp!, text.trim()), '_blank', 'noopener')}
        >
          <MessageCircle className="w-4 h-4" /> Abrir WhatsApp
        </Button>
      </div>
    </div>
  )
}
