import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Skeleton, SwissEmptyState, SwissFormSelect, SwissTextarea } from '@/shared/ui'
import { apiErrorMessage } from '@/shared/api/api-error'
import { WhatsappMessagesService } from '../api/whatsapp-messages.service'
import { sampleText } from '../lib'
import type { WhatsappTemplate } from '../types/whatsapp-messages.types'

/** Textos con los que empieza cada mensaje de WhatsApp. */
export function WhatsappTemplatesPanel() {
  const [kind, setKind] = useState('')
  const { data, isError, refetch } = useQuery({ queryKey: ['whatsapp-templates'], queryFn: WhatsappMessagesService.templates })
  const selected = data?.find((t) => t.kind === kind) ?? data?.[0]

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
        <MessageCircle className="w-4 h-4" aria-hidden="true" /> Mensajes de WhatsApp
      </h2>
      <p className="mb-4 text-caption leading-relaxed text-uecg-gray">
        Textos con los que empieza «Escribir por WhatsApp» en estudiantes, citaciones y reuniones. Nada se envía solo: cada mensaje se revisa y se manda a mano.
      </p>
      {isError ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
      ) : !data || !selected ? (
        <Skeleton className="h-56" />
      ) : (
        <>
          <label htmlFor="whatsapp-kind" className="label-swiss block">
            Mensaje
          </label>
          <SwissFormSelect
            id="whatsapp-kind"
            wrapperClassName="md:max-w-xs"
            options={data.map((t) => ({ value: t.kind, label: t.label }))}
            value={selected.kind}
            onChange={(e) => setKind(e.target.value)}
          />
          <Editor key={`${selected.kind}|${selected.body}`} template={selected} />
        </>
      )}
    </section>
  )
}

function Editor({ template }: { template: WhatsappTemplate }) {
  const queryClient = useQueryClient()
  const [body, setBody] = useState(template.body)
  const save = useMutation({
    mutationFn: (next: string) => WhatsappMessagesService.update(template.kind, next),
    onSuccess: () => {
      toast.success('Mensaje guardado')
      return queryClient.invalidateQueries({ queryKey: ['whatsapp-templates'] })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo guardar el mensaje.')),
  })
  const changed = body.trim() !== template.body.trim()

  return (
    <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
      <div>
        <SwissTextarea id="whatsapp-body" aria-label="Texto del mensaje" rows={8} maxLength={700} showCount value={body} onChange={(e) => setBody(e.target.value)} />
        <p className="label-swiss mt-3">Datos que se llenan solos</p>
        <div className="flex flex-wrap gap-2">
          {template.variables.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setBody((b) => `${b}${!b || b.endsWith(' ') ? '' : ' '}{${v}}`.slice(0, 700))}
              className="cursor-pointer border border-uecg-line px-2 py-1 text-caption text-uecg-text hover:bg-uecg-surface"
            >
              {`{${v}}`}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col">
        <p className="label-swiss">Ejemplo</p>
        <p className="whitespace-pre-line break-words border border-uecg-line bg-uecg-surface p-3 text-xs leading-relaxed text-uecg-text">{sampleText(body) || '—'}</p>
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {body.trim() !== template.original.trim() && (
            <Button variant="secondary" disabled={save.isPending} onClick={() => setBody(template.original)}>
              Volver al texto original
            </Button>
          )}
          <Button loading={save.isPending} disabled={!changed || body.trim().length < 10} onClick={() => save.mutate(body.trim())}>
            Guardar mensaje
          </Button>
        </div>
      </div>
    </div>
  )
}
