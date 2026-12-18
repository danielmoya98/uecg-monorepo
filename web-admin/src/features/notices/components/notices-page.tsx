import { useMemo, useState } from 'react'
import { Megaphone, Send, Smartphone, Users, History, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-header'
import { SwissEmptyState, Spinner, Button } from '@/shared/ui'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { useAudienceOptions, useNoticeHistory, usePreviewAudience, useSendNotice } from '../hooks/use-notices'
import type { AudiencePreview, ClassroomTarget, NoticeType } from '../types/notices.types'
import { useSaveAndClose } from '@/shared/hooks/use-save-feedback'

const TYPE_OPTIONS: { value: NoticeType; label: string; tone: string }[] = [
  { value: 'INFO', label: 'Información', tone: 'bg-blue-50 text-uecg-blue border-uecg-line' },
  { value: 'WARNING', label: 'Advertencia', tone: 'bg-amber-50 text-amber-700 border-amber-100' },
  { value: 'CRITICAL', label: 'Urgente', tone: 'bg-red-50 text-red-700 border-red-100' },
]

const ROLE_LABELS: Record<string, string> = {
  PADRE: 'Padres de familia',
  ESTUDIANTE: 'Estudiantes',
  DOCENTE: 'Docentes',
  DIRECTOR: 'Dirección',
  PORTERO: 'Portería',
  SUPER_ADMIN: 'Administrador del sistema',
}

const TARGETS: { value: ClassroomTarget; label: string }[] = [
  { value: 'PADRE', label: 'Padres' },
  { value: 'ESTUDIANTE', label: 'Estudiantes' },
  { value: 'DOCENTE', label: 'Docentes' },
]

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

const labelClass = 'text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block'
const inputClass =
  'w-full border border-uecg-line bg-white px-3 py-3 text-xs font-bold text-uecg-dark outline-none focus:border-uecg-blue'

export default function NoticesPage() {
  const { data: options, isLoading: loadingOptions } = useAudienceOptions()
  const [page, setPage] = useState(1)
  const { data: history, isLoading: loadingHistory } = useNoticeHistory(page)
  const previewMutation = usePreviewAudience()
  const sendMutation = useSendNotice()

  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState<NoticeType>('INFO')
  const [roles, setRoles] = useState<string[]>([])
  const [classroomIds, setClassroomIds] = useState<string[]>([])
  const [targets, setTargets] = useState<ClassroomTarget[]>(['PADRE', 'ESTUDIANTE'])
  const [preview, setPreview] = useState<AudiencePreview | null>(null)

  const audience = useMemo(
    () => ({ roles, classroomIds, classroomTargets: classroomIds.length > 0 ? targets : [] }),
    [roles, classroomIds, targets],
  )
  const hasAudience = roles.length > 0 || classroomIds.length > 0
  const canReview = title.trim().length >= 3 && message.trim().length >= 3 && hasAudience

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canReview) return
    previewMutation.mutate(audience, { onSuccess: setPreview })
  }

  // Enviado: «✓ Enviado» en el botón y, al cerrarse la confirmación, el formulario queda limpio.
  const { saved: sent, done: sentAndClose } = useSaveAndClose(!!preview, () => {
    setPreview(null)
    setTitle('')
    setMessage('')
    setRoles([])
    setClassroomIds([])
    setPage(1)
  })

  const handleSend = () => {
    sendMutation.mutate(
      { title: title.trim(), message: message.trim(), type, ...audience },
      { onSuccess: sentAndClose },
    )
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      <PageHeader
        title="Avisos y Comunicados"
        description="Envía un aviso a roles o cursos: llega como notificación push al celular y queda en su bandeja de notificaciones."
      />

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <form onSubmit={handleReview} className="xl:col-span-3 flex flex-col gap-5 border border-uecg-line bg-white p-4 sm:p-6">
          <div>
            <label htmlFor="notice-title" className={labelClass}>Título</label>
            <input id="notice-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Ej. Suspensión de clases" className={inputClass} />
          </div>

          <div>
            <label htmlFor="notice-message" className={labelClass}>Mensaje</label>
            <textarea id="notice-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={5} placeholder="Escribe el comunicado…" className={`${inputClass} resize-none font-medium`} />
            <p className="mt-1 text-right text-micro font-bold tracking-widest text-uecg-gray">{message.length}/1000</p>
          </div>

          <div>
            <span className={labelClass}>Tipo de aviso</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TYPE_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setType(t.value)}
                  className={`border px-3 py-3 text-micro font-black uppercase tracking-widest cursor-pointer transition-all ${
                    type === t.value ? `${t.tone} ring-2 ring-uecg-blue` : 'border-uecg-line bg-white text-uecg-gray hover:bg-gray-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className={labelClass}>Destinatarios por rol</span>
            {loadingOptions ? (
              <Spinner size="md" label="" className="w-5 h-5 text-uecg-blue" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {options?.roles.map((r) => (
                  <label key={r.name} className="flex items-center justify-between gap-2 border border-uecg-line bg-white px-3 py-2.5 cursor-pointer hover:bg-gray-50">
                    <span className="flex items-center gap-2 text-caption font-black uppercase tracking-wide text-uecg-dark">
                      <input type="checkbox" checked={roles.includes(r.name)} onChange={() => setRoles((x) => toggle(x, r.name))} className="h-4 w-4 accent-uecg-blue" />
                      {ROLE_LABELS[r.name] ?? r.name.replace(/_/g, ' ')}
                    </span>
                    <span className="text-micro font-bold text-uecg-gray">{r.users}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <span className={labelClass}>O por curso</span>
            <div className="max-h-48 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-2 border border-uecg-line p-2">
              {options?.classrooms.length === 0 && (
                <p className="col-span-full p-3 text-center text-micro font-bold uppercase tracking-widest text-uecg-gray">Sin cursos en la gestión vigente</p>
              )}
              {options?.classrooms.map((c) => (
                <label key={c.id} className="flex items-center gap-2 px-2 py-2 text-caption font-bold uppercase tracking-wide text-uecg-dark cursor-pointer hover:bg-gray-50">
                  <input type="checkbox" checked={classroomIds.includes(c.id)} onChange={() => setClassroomIds((x) => toggle(x, c.id))} className="h-4 w-4 accent-uecg-blue" />
                  {c.label}
                </label>
              ))}
            </div>
            {classroomIds.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">Llega a:</span>
                {TARGETS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTargets((x) => toggle(x, t.value))}
                    className={`border px-3 py-1.5 text-micro font-black uppercase tracking-widest cursor-pointer ${
                      targets.includes(t.value) ? 'border-uecg-blue bg-uecg-blue text-white' : 'border-uecg-line bg-white text-uecg-gray'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button variant="primary" size="lg"
            type="submit"
            loading={previewMutation.isPending}
            loadingText="Contando destinatarios…"
            leftIcon={<Send className="w-4 h-4" />}
            disabled={!canReview}
            disabledReason="Escribe el título y el mensaje, y elige a quién va dirigido"
          >
            Revisar y enviar
          </Button>
        </form>

        <section className="xl:col-span-2 flex flex-col gap-3 border border-uecg-line bg-white p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-caption font-black uppercase tracking-widest text-uecg-dark border-b border-uecg-line pb-3">
            <History className="w-4 h-4 text-uecg-blue" /> Avisos enviados
          </h2>
          {loadingHistory ? (
            <div className="flex justify-center p-8"><Spinner size="lg" className="text-uecg-blue" /></div>
          ) : !history || history.data.length === 0 ? (
            <SwissEmptyState icon={Megaphone} title="Sin avisos enviados" description="Los avisos que envíes aparecerán aquí." />
          ) : (
            <>
              {history.data.map((n) => (
                <article key={n.id} className="border border-uecg-line p-3 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wide text-uecg-dark">{n.title}</h3>
                    <time className="shrink-0 text-micro font-bold uppercase tracking-widest text-uecg-gray">
                      {new Date(n.createdAt).toLocaleString('es-BO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </time>
                  </div>
                  <p className="text-caption leading-relaxed text-uecg-text line-clamp-3">{n.message}</p>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
                    <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" />{n.recipientsCount}</span>
                    <span className="inline-flex items-center gap-1"><Smartphone className="w-3 h-3" />{n.pushSent} push{n.pushFailed > 0 ? ` · ${n.pushFailed} fallidos` : ''}</span>
                    <span>{n.sender.fullName}</span>
                  </p>
                </article>
              ))}
              {history.meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-micro font-black uppercase tracking-widest">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
                  <span className="text-uecg-gray">{page} / {history.meta.totalPages}</span>
                  <Button variant="secondary" disabled={page >= history.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Siguiente</Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <DrawerShell
        isOpen={!!preview}
        onClose={() => setPreview(null)}
        title="Confirmar envío"
        kicker="Aviso masivo"
        icon={<Megaphone className="w-5 h-5 text-white" />}
        headerVariant="warning"
        isSubmitting={sendMutation.isPending}
        maxWidth="max-w-[460px]"
      >
        <DrawerBody className="flex flex-col gap-4">
          <div className="border border-amber-100 bg-amber-50 p-4 flex gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700" />
            <p className="text-caption font-bold leading-relaxed text-amber-700">
              Un aviso enviado no se puede retirar. Revisa el contenido y la cantidad de destinatarios.
            </p>
          </div>
          <div className="border border-uecg-line p-4">
            <p className="text-xs font-black uppercase tracking-wide text-uecg-dark">{title}</p>
            <p className="mt-2 whitespace-pre-line text-caption leading-relaxed text-uecg-text">{message}</p>
          </div>
          <div className="border border-uecg-line p-4 flex flex-col gap-2">
            <p className="text-3xl font-black text-uecg-dark">{preview?.total ?? 0}</p>
            <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">
              personas recibirán el aviso · {preview?.withDevice ?? 0} con celular registrado (push)
            </p>
            <ul className="mt-1 flex flex-col gap-1">
              {preview?.byGroup.map((g) => (
                <li key={g.label} className="flex justify-between text-micro font-bold uppercase tracking-widest text-uecg-text">
                  <span>{g.label}</span><span>{g.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </DrawerBody>
        <div className="p-4 sm:p-5 border-t border-uecg-line bg-gray-50 flex flex-wrap justify-end gap-3 shrink-0">
          <button type="button" onClick={() => setPreview(null)} disabled={sendMutation.isPending} className="px-5 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray hover:bg-gray-200 cursor-pointer disabled:opacity-40">
            Volver
          </button>
          <Button variant="primary" size="lg"
            onClick={handleSend}
            loading={sendMutation.isPending}
            loadingText="Enviando…"
            saved={sent}
            savedText="Enviado"
            disabled={(preview?.total ?? 0) === 0}
            disabledReason="Nadie recibiría el aviso con estos destinatarios"
          >
            Enviar a {preview?.total ?? 0}
          </Button>
        </div>
      </DrawerShell>
    </div>
  )
}
