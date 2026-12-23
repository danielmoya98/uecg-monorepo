import { useState, type ReactNode } from 'react'
import { Award, CalendarDays, ClipboardList, ExternalLink, Globe, History, Images, Megaphone, MessageCircle, Quote, RotateCcw, Save, Shapes } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-header'
import { Button, DateField, SwissEmptyState, Tabs, confirm, SkeletonDetail } from '@/shared/ui'
import { useResetWebsiteSection, useSaveWebsiteSection, useWebsite } from '../hooks/use-website'
import { FieldInput, ListEditor, inputClass, labelClass, type Catalogs, type FieldDef } from './list-editor'
import { PhotoLibrary } from './photo-library'
import { missingFields } from '../lib/missing-fields'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { leaveThen } from '@/shared/lib/unsaved-changes'
import type {
  WebsiteAchievement,
  WebsiteActivity,
  WebsiteAdmin,
  WebsiteAdmissionItem,
  WebsiteCalendarDate,
  WebsiteContact,
  WebsiteMilestone,
  WebsiteNotice,
  WebsiteSectionKey,
  WebsiteSectionMeta,
  WebsiteTestimonial,
} from '../types/website.types'

const LANDING_URL = import.meta.env.VITE_LANDING_URL || 'http://localhost:4321'

const TABS: { value: WebsiteSectionKey; label: string; icon: ReactNode; hint: string }[] = [
  { value: 'notices', label: 'Comunicados', icon: <Megaphone className="h-4 w-4" />, hint: 'Noticias públicas del colegio. La landing muestra cuatro: la más reciente con foto, destacada, y las tres siguientes. Los avisos personales a cada familia se siguen enviando desde «Avisos y Comunicados».' },
  { value: 'activities', label: 'Actividades', icon: <Shapes className="h-4 w-4" />, hint: 'Tarjetas de «Más allá del aula». Cada una abre un visor con sus fotos.' },
  { value: 'achievements', label: 'Logros', icon: <Award className="h-4 w-4" />, hint: 'Lista «Lo que llevamos logrado», debajo de las actividades.' },
  { value: 'history', label: 'Historia', icon: <History className="h-4 w-4" />, hint: 'Línea de tiempo del colegio: fundación, ampliaciones y momentos importantes. Se ordena sola por año. Sin hitos, la sección no aparece.' },
  { value: 'testimonials', label: 'Testimonios', icon: <Quote className="h-4 w-4" />, hint: 'El primero sale destacado. Usa solo el nombre de pila y pide permiso a cada familia.' },
  { value: 'calendar', label: 'Calendario', icon: <CalendarDays className="h-4 w-4" />, hint: 'Fechas clave de la gestión que se muestran en la sección «Gestión».' },
  { value: 'admissions', label: 'Inscripciones', icon: <ClipboardList className="h-4 w-4" />, hint: 'Requisitos, fechas y pasos para las familias nuevas. Es informativa: la página no recibe datos ni inscribe a nadie. Sin fechas dice «por confirmar».' },
  { value: 'photos', label: 'Fotos', icon: <Images className="h-4 w-4" />, hint: 'Sube fotos del colegio y elige cuál va en cada lugar fijo de la página. Las que subas también aparecen al elegir la foto de un comunicado o una actividad.' },
  { value: 'contact', label: 'Contacto', icon: <MessageCircle className="h-4 w-4" />, hint: 'Número de WhatsApp de todos los botones «Escríbenos» y horario de atención.' },
]

const NOTICE_FIELDS: FieldDef<WebsiteNotice>[] = [
  { name: 'title', label: 'Título', kind: 'text', max: 120, wide: true },
  { name: 'date', label: 'Fecha', kind: 'date' },
  { name: 'tag', label: 'Etiqueta', kind: 'text', max: 30, placeholder: 'Ej. Boletines' },
  { name: 'text', label: 'Texto', kind: 'textarea', max: 600, wide: true },
  { name: 'photo', label: 'Foto (opcional)', kind: 'photo', optional: true },
]
const ACTIVITY_FIELDS: FieldDef<WebsiteActivity>[] = [
  { name: 'title', label: 'Título', kind: 'text', max: 80 },
  { name: 'when', label: 'Cuándo', kind: 'text', max: 40, placeholder: 'Ej. Cada trimestre' },
  { name: 'text', label: 'Descripción', kind: 'textarea', max: 300, wide: true },
  { name: 'photo', label: 'Foto de la tarjeta', kind: 'photo' },
  { name: 'photos', label: 'Más fotos para el visor (opcional)', kind: 'photos', max: 8, optional: true },
]
const ACHIEVEMENT_FIELDS: FieldDef<WebsiteAchievement>[] = [
  { name: 'year', label: 'Año', kind: 'text', max: 4, placeholder: '2026' },
  { name: 'text', label: 'Logro', kind: 'textarea', max: 300, wide: true },
]
const HISTORY_FIELDS: FieldDef<WebsiteMilestone>[] = [
  { name: 'title', label: 'Título', kind: 'text', max: 80, placeholder: 'Ej. Abrimos las puertas' },
  { name: 'year', label: 'Año', kind: 'text', max: 4, placeholder: '2022' },
  { name: 'text', label: 'Qué pasó', kind: 'textarea', max: 300, wide: true },
]
const TESTIMONIAL_FIELDS: FieldDef<WebsiteTestimonial>[] = [
  { name: 'quote', label: 'Testimonio', kind: 'textarea', max: 400, wide: true },
  { name: 'name', label: 'Nombre', kind: 'text', max: 60, placeholder: 'Solo el nombre de pila' },
  { name: 'who', label: 'Quién es', kind: 'text', max: 100, placeholder: 'Ej. Mamá de un estudiante de 2.º de secundaria' },
  { name: 'avatar', label: 'Avatar', kind: 'avatar' },
]
const CALENDAR_FIELDS: FieldDef<WebsiteCalendarDate>[] = [
  { name: 'title', label: 'Título', kind: 'text', max: 80 },
  { name: 'date', label: 'Fecha', kind: 'date' },
  { name: 'text', label: 'Descripción', kind: 'textarea', max: 200, wide: true },
]
const REQUIREMENT_FIELDS: FieldDef<WebsiteAdmissionItem>[] = [
  { name: 'title', label: 'Para quién', kind: 'text', max: 80, placeholder: 'Ej. Viene de otro colegio', wide: true },
  { name: 'text', label: 'Documentos, uno por línea', kind: 'textarea', max: 600, wide: true },
]
const STEP_FIELDS: FieldDef<WebsiteAdmissionItem>[] = [
  { name: 'title', label: 'Paso', kind: 'text', max: 80, wide: true },
  { name: 'text', label: 'Explicación', kind: 'textarea', max: 600, wide: true },
]

const today = () => new Date().toISOString().slice(0, 10)
const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('es-BO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function WebsitePage() {
  const { data, isLoading, isError } = useWebsite()
  const [tab, setTab] = useState<WebsiteSectionKey>('notices')

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Sitio Web"
        description="Lo que ven las familias en la página pública del colegio. Las fotos se suben y se eligen aquí mismo, en «Fotos»."
      >
        <a href={LANDING_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 border border-uecg-line-strong bg-uecg-card px-4 text-caption font-black uppercase tracking-widest text-uecg-text hover:border-uecg-blue hover:text-uecg-blue">
          <ExternalLink className="h-4 w-4" /> Ver sitio
        </a>
      </PageHeader>

      {isLoading ? (
        <SkeletonDetail sections={3} label="Cargando el sitio web" />
      ) : isError || !data ? (
        <SwissEmptyState icon={Globe} title="No se pudo cargar el sitio web" description="Revisa la conexión con el servidor e inténtalo de nuevo." />
      ) : (
        <div className="border border-uecg-line bg-uecg-card">
          <Tabs
            value={tab}
            onValueChange={(v) =>
              // Cambiar de pestaña desmonta la sección: pregunta si hay cambios sin publicar.
              leaveThen(() => setTab(v as WebsiteSectionKey))
            }
            aria-label="Secciones del sitio web"
            items={TABS.map((t) => ({ value: t.value, label: t.label, icon: t.icon }))}
          />
          <div className="p-4 sm:p-6">
            <p className="mb-5 max-w-3xl text-caption leading-relaxed text-uecg-gray">{TABS.find((t) => t.value === tab)!.hint}</p>
            {/* La clave remonta el editor cuando cambia lo guardado (tras guardar o restablecer). */}
            <SectionEditor key={`${tab}-${data.meta[tab].updatedAt ?? 'provisional'}`} section={tab} admin={data} />
          </div>
        </div>
      )}
    </div>
  )
}

function SectionEditor({ section, admin }: { section: WebsiteSectionKey; admin: WebsiteAdmin }) {
  const catalogs: Catalogs = {
    photos: [...admin.uploadedPhotos, ...admin.photos.map((p) => ({ ...p, label: `${p.label} (muestra)` }))],
    uploaded: new Set(admin.uploadedPhotos.map((p) => p.id)),
    avatars: admin.avatars,
  }
  const { sections, limits, meta } = admin
  switch (section) {
    case 'notices':
      return (
        <ListSection
          section="notices" meta={meta.notices} initial={sections.notices.items} wrap={(items) => ({ items })}
          fields={NOTICE_FIELDS} limit={limits.notices} noun="comunicado" catalogs={catalogs}
          empty={() => ({ date: today(), tag: '', title: '', text: '', photo: null })} titleOf={(n) => n.title}
        />
      )
    case 'activities':
      return (
        <ListSection
          section="activities" meta={meta.activities} initial={sections.activities.items} wrap={(items) => ({ items })}
          fields={ACTIVITY_FIELDS} limit={limits.activities} noun="actividad" catalogs={catalogs}
          empty={() => ({ photo: catalogs.photos[0]?.id ?? null, title: '', when: '', text: '' })} titleOf={(a) => a.title}
        />
      )
    case 'achievements':
      return (
        <ListSection
          section="achievements" meta={meta.achievements} initial={sections.achievements.items} wrap={(items) => ({ items })}
          fields={ACHIEVEMENT_FIELDS} limit={limits.achievements} noun="logro" catalogs={catalogs}
          empty={() => ({ year: String(new Date().getFullYear()), text: '' })} titleOf={(a) => `${a.year} · ${a.text}`}
        />
      )
    case 'history':
      return (
        <ListSection
          section="history" meta={meta.history} initial={sections.history.items} wrap={(items) => ({ items })}
          fields={HISTORY_FIELDS} limit={limits.history} noun="hito" catalogs={catalogs}
          empty={() => ({ year: '', title: '', text: '' })} titleOf={(m) => `${m.year} · ${m.title}`}
        />
      )
    case 'testimonials':
      return (
        <ListSection
          section="testimonials" meta={meta.testimonials} initial={sections.testimonials.items} wrap={(items) => ({ items })}
          fields={TESTIMONIAL_FIELDS} limit={limits.testimonials} noun="testimonio" catalogs={catalogs}
          empty={() => ({ quote: '', name: '', who: '', avatar: admin.avatars[0]?.id ?? 'woman' })} titleOf={(t) => t.name}
        />
      )
    case 'calendar':
      return <CalendarSection admin={admin} catalogs={catalogs} />
    case 'admissions':
      return <AdmissionsSection admin={admin} catalogs={catalogs} />
    case 'photos':
      return <PhotosSection admin={admin} catalogs={catalogs} />
    case 'contact':
      return <ContactSection admin={admin} catalogs={catalogs} />
  }
}

// ── Pie común: quién editó, restablecer y publicar ──

interface FooterProps {
  section: WebsiteSectionKey
  meta: WebsiteSectionMeta
  dirty: boolean
  saving: boolean
  onSave: () => void
}

function SectionFooter({ section, meta, dirty, saving, onSave }: FooterProps) {
  const reset = useResetWebsiteSection(section)
  const sectionName = TABS.find((t) => t.value === section)?.label ?? section
  // Aviso al salir o cambiar de pestaña con cambios sin publicar (DECISIONES_UX §12).
  useUnsavedChanges(dirty, { label: `la sección «${sectionName}» del sitio web` })
  const handleReset = async () => {
    const ok = await confirm({
      title: `¿Restablecer la sección «${TABS.find((t) => t.value === section)?.label ?? section}»?`,
      consequences: ['Vuelve al contenido provisional de la landing.', 'Lo que guardaste aquí se pierde.'],
      confirmLabel: 'Restablecer sección',
      tone: 'danger',
    })
    if (ok) reset.mutate()
  }
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-uecg-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
        {meta.customized && meta.updatedAt
          ? `Publicado ${formatDate(meta.updatedAt)}${meta.updatedBy ? ` por ${meta.updatedBy}` : ''}`
          : 'Contenido provisional (aún no editado)'}
        {dirty && <span className="ml-2 text-amber-600">· Cambios sin guardar</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        {meta.customized && (
          <Button variant="ghost" leftIcon={<RotateCcw className="h-4 w-4" />} loading={reset.isPending} onClick={handleReset}>
            Restablecer
          </Button>
        )}
        <Button variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={saving} disabled={!dirty} onClick={onSave}>
          Publicar cambios
        </Button>
      </div>
    </div>
  )
}

function useDraft<T>(initial: T) {
  const [draft, setDraft] = useState<T>(initial)
  const [error, setError] = useState<string | null>(null)
  return { draft, setDraft, error, setError, dirty: JSON.stringify(draft) !== JSON.stringify(initial) }
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? <p role="alert" className="mt-4 text-caption font-bold text-uecg-danger">{error}</p> : null
}

// ── Secciones con lista ──

type ListKey = 'history' | 'notices' | 'activities' | 'achievements' | 'testimonials'

interface ListSectionProps<K extends ListKey, T> {
  section: K
  meta: WebsiteSectionMeta
  initial: T[]
  wrap: (items: T[]) => { items: T[] }
  fields: FieldDef<T>[]
  limit: number
  noun: string
  catalogs: Catalogs
  empty: () => T
  titleOf: (item: T) => string
}

function ListSection<K extends ListKey, T>({ section, meta, initial, wrap, fields, limit, noun, catalogs, empty, titleOf }: ListSectionProps<K, T>) {
  const { draft, setDraft, error, setError, dirty } = useDraft(initial)
  const save = useSaveWebsiteSection(section)
  const onSave = () => {
    const missing = missingFields(draft, fields)
    setError(missing)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (!missing) save.mutate(wrap(draft) as any)
  }
  return (
    <>
      <ListEditor items={draft} onChange={setDraft} fields={fields} empty={empty} limit={limit} noun={noun} titleOf={titleOf} catalogs={catalogs} />
      <ErrorLine error={error} />
      <SectionFooter section={section} meta={meta} dirty={dirty} saving={save.isPending} onSave={onSave} />
    </>
  )
}

// ── Calendario: año + fechas ──

function CalendarSection({ admin, catalogs }: { admin: WebsiteAdmin; catalogs: Catalogs }) {
  const initial = admin.sections.calendar
  const { draft, setDraft, error, setError, dirty } = useDraft(initial)
  const save = useSaveWebsiteSection('calendar')
  const onSave = () => {
    const missing = !/^\d{4}$/.test(String(draft.year)) ? 'Indica el año de la gestión (4 dígitos).' : missingFields(draft.dates, CALENDAR_FIELDS)
    setError(missing)
    if (!missing) save.mutate({ ...draft, year: Number(draft.year) })
  }
  return (
    <>
      <div className="mb-5 max-w-40">
        <label htmlFor="calendar-year" className={labelClass}>Gestión</label>
        <input id="calendar-year" inputMode="numeric" maxLength={4} value={draft.year} onChange={(e) => setDraft({ ...draft, year: Number(e.target.value.replace(/\D/g, '')) })} className={inputClass} />
      </div>
      <ListEditor
        items={draft.dates} onChange={(dates) => setDraft({ ...draft, dates })} fields={CALENDAR_FIELDS}
        empty={() => ({ date: `${draft.year}-01-01`, title: '', text: '' })} limit={admin.limits.calendarDates}
        noun="fecha" titleOf={(d) => d.title} catalogs={catalogs}
      />
      <ErrorLine error={error} />
      <SectionFooter section="calendar" meta={admin.meta.calendar} dirty={dirty} saving={save.isPending} onSave={onSave} />
    </>
  )
}

// ── Inscripciones: fechas, requisitos y pasos ──

function AdmissionsSection({ admin, catalogs }: { admin: WebsiteAdmin; catalogs: Catalogs }) {
  const { draft, setDraft, error, setError, dirty } = useDraft(admin.sections.admissions)
  const save = useSaveWebsiteSection('admissions')
  const onSave = () => {
    const missing = !/^\d{4}$/.test(String(draft.year))
      ? 'Indica el año de la gestión (4 dígitos).'
      : draft.opens && draft.closes && draft.closes < draft.opens
        ? 'Las inscripciones no pueden cerrar antes de empezar.'
        : missingFields(draft.requirements, REQUIREMENT_FIELDS) ?? missingFields(draft.steps, STEP_FIELDS)
    setError(missing)
    if (!missing) save.mutate(draft)
  }
  const empty = () => ({ title: '', text: '' })
  const heading = 'mt-8 mb-3 text-caption font-black uppercase tracking-widest text-uecg-text'
  return (
    <>
      <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="admissions-year" className={labelClass}>Gestión</label>
          <input id="admissions-year" inputMode="numeric" maxLength={4} value={draft.year} onChange={(e) => setDraft({ ...draft, year: Number(e.target.value.replace(/\D/g, '')) })} className={inputClass} />
        </div>
        <div>
          <label htmlFor="admissions-opens" className={labelClass}>Empiezan (opcional)</label>
          <DateField id="admissions-opens" value={draft.opens ?? ''} onChange={(e) => setDraft({ ...draft, opens: e.target.value || null })} className={inputClass} />
        </div>
        <div>
          <label htmlFor="admissions-closes" className={labelClass}>Terminan (opcional)</label>
          <DateField id="admissions-closes" value={draft.closes ?? ''} onChange={(e) => setDraft({ ...draft, closes: e.target.value || null })} className={inputClass} />
        </div>
      </div>
      <h2 className={heading}>Requisitos</h2>
      <ListEditor
        items={draft.requirements} onChange={(requirements) => setDraft({ ...draft, requirements })} fields={REQUIREMENT_FIELDS}
        empty={empty} limit={admin.limits.admissionRequirements} noun="requisito" titleOf={(r) => r.title} catalogs={catalogs}
      />
      <h2 className={heading}>Pasos</h2>
      <ListEditor
        items={draft.steps} onChange={(steps) => setDraft({ ...draft, steps })} fields={STEP_FIELDS}
        empty={empty} limit={admin.limits.admissionSteps} noun="paso" titleOf={(p) => p.title} catalogs={catalogs}
      />
      <ErrorLine error={error} />
      <SectionFooter section="admissions" meta={admin.meta.admissions} dirty={dirty} saving={save.isPending} onSave={onSave} />
    </>
  )
}

// ── Fotos: las subidas y la de cada lugar fijo ──

function PhotosSection({ admin, catalogs }: { admin: WebsiteAdmin; catalogs: Catalogs }) {
  const { draft, setDraft, dirty } = useDraft(admin.sections.photos)
  const save = useSaveWebsiteSection('photos')
  return (
    <>
      <PhotoLibrary admin={admin} />
      <h2 className="mt-8 mb-3 text-caption font-black uppercase tracking-widest text-uecg-text">Foto de cada lugar</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {admin.spots.map((s) => (
          <div key={s.id}>
            <label htmlFor={`spot-${s.id}`} className={labelClass}>{s.label}</label>
            <FieldInput<Record<string, string>>
              field={{ name: s.id, label: s.label, kind: 'photo' }} id={`spot-${s.id}`} value={draft[s.id]} catalogs={catalogs}
              onChange={(v) => setDraft({ ...draft, [s.id]: String(v ?? '') })}
            />
          </div>
        ))}
      </div>
      <SectionFooter section="photos" meta={admin.meta.photos} dirty={dirty} saving={save.isPending} onSave={() => save.mutate(draft)} />
    </>
  )
}

// ── Contacto ──

const CONTACT_FIELDS: FieldDef<WebsiteContact>[] = [
  { name: 'whatsapp', label: 'WhatsApp de Dirección', kind: 'text', max: 15, placeholder: '59171234567' },
  { name: 'days', label: 'Días de atención', kind: 'text', max: 60 },
  { name: 'hours', label: 'Horario de atención', kind: 'text', max: 60 },
]

function ContactSection({ admin, catalogs }: { admin: WebsiteAdmin; catalogs: Catalogs }) {
  const { draft, setDraft, error, setError, dirty } = useDraft(admin.sections.contact)
  const save = useSaveWebsiteSection('contact')
  const onSave = () => {
    const missing = !/^\d{8,15}$/.test(draft.whatsapp)
      ? 'El WhatsApp va solo con dígitos y el código de país, sin «+» ni espacios (ej. 59171234567).'
      : missingFields([draft], CONTACT_FIELDS)
    setError(missing)
    if (!missing) save.mutate(draft)
  }
  return (
    <>
      <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-3">
        {CONTACT_FIELDS.map((f) => (
          <div key={f.name}>
            <label htmlFor={`contact-${f.name}`} className={labelClass}>{f.label}</label>
            <FieldInput field={f} id={`contact-${f.name}`} value={draft[f.name]} catalogs={catalogs} onChange={(v) => setDraft({ ...draft, [f.name]: String(v ?? '') })} />
          </div>
        ))}
      </div>
      <p className="mt-3 text-micro font-bold uppercase tracking-widest text-uecg-gray">
        Vista previa del enlace: wa.me/{draft.whatsapp || '…'}
      </p>
      <ErrorLine error={error} />
      <SectionFooter section="contact" meta={admin.meta.contact} dirty={dirty} saving={save.isPending} onSave={onSave} />
    </>
  )
}
