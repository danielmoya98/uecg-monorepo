import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/shared/ui'
import type { CatalogOption } from '../types/website.types'

export const labelClass = 'text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5 block'
export const inputClass =
  'w-full border border-uecg-line bg-uecg-card px-3 py-2.5 text-xs font-bold text-uecg-text outline-none focus:border-uecg-blue'

export type FieldKind = 'text' | 'textarea' | 'date' | 'photo' | 'avatar'

export interface FieldDef<T> {
  name: keyof T & string
  label: string
  kind: FieldKind
  max?: number
  placeholder?: string
  /** Puede quedar vacío (p. ej. comunicado sin foto). */
  optional?: boolean
  /** Ocupa toda la fila en pantallas anchas. */
  wide?: boolean
}

export interface Catalogs {
  photos: CatalogOption[]
  avatars: CatalogOption[]
}

interface FieldInputProps<T> {
  field: FieldDef<T>
  value: unknown
  onChange: (value: unknown) => void
  catalogs: Catalogs
  id: string
}

export function FieldInput<T>({ field, value, onChange, catalogs, id }: FieldInputProps<T>) {
  const text = (value as string | null) ?? ''
  if (field.kind === 'photo' || field.kind === 'avatar') {
    const options = field.kind === 'photo' ? catalogs.photos : catalogs.avatars
    return (
      <select id={id} value={text} onChange={(e) => onChange(e.target.value || null)} className={inputClass}>
        {field.optional && <option value="">Sin foto</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    )
  }
  if (field.kind === 'textarea') {
    return (
      <>
        <textarea id={id} value={text} onChange={(e) => onChange(e.target.value)} maxLength={field.max} rows={3} placeholder={field.placeholder} className={`${inputClass} resize-y font-medium`} />
        {field.max && <p className="mt-1 text-right text-micro font-bold tracking-widest text-uecg-gray">{text.length}/{field.max}</p>}
      </>
    )
  }
  return (
    <input
      id={id}
      type={field.kind === 'date' ? 'date' : 'text'}
      value={text}
      onChange={(e) => onChange(e.target.value)}
      maxLength={field.max}
      placeholder={field.placeholder}
      className={inputClass}
    />
  )
}

interface ListEditorProps<T> {
  items: T[]
  onChange: (items: T[]) => void
  fields: FieldDef<T>[]
  empty: () => T
  limit: number
  /** Nombre en singular para los botones: «comunicado», «actividad»… */
  noun: string
  titleOf: (item: T) => string
  catalogs: Catalogs
}

/** Lista editable: agregar, quitar y reordenar elementos de una sección del sitio. */
export function ListEditor<T>({ items, onChange, fields, empty, limit, noun, titleOf, catalogs }: ListEditorProps<T>) {
  const update = (i: number, patch: Partial<T>) => onChange(items.map((it, k) => (k === i ? { ...it, ...patch } : it)))
  const move = (i: number, to: number) => {
    const next = [...items]
    const [it] = next.splice(i, 1)
    next.splice(to, 0, it)
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 && (
        <p className="border border-dashed border-uecg-line p-6 text-center text-caption font-bold text-uecg-gray">
          Sin elementos: esta parte no se mostrará en la landing.
        </p>
      )}
      {items.map((item, i) => (
        <fieldset key={i} className="border border-uecg-line bg-uecg-card p-4">
          <legend className="sr-only">{`${noun} ${i + 1}`}</legend>
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-uecg-line pb-3">
            <p className="min-w-0 truncate text-caption font-black uppercase tracking-wide text-uecg-text">
              <span className="text-uecg-gray">{i + 1}.</span> {titleOf(item) || `Nuevo ${noun}`}
            </p>
            <div className="flex shrink-0 gap-1">
              <Button size="icon" variant="ghost" aria-label={`Subir ${noun} ${i + 1}`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" aria-label={`Bajar ${noun} ${i + 1}`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}><ArrowDown className="h-4 w-4" /></Button>
              <Button size="icon" variant="danger-outline" aria-label={`Quitar ${noun} ${i + 1}`} onClick={() => onChange(items.filter((_, k) => k !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {fields.map((f) => {
              const id = `${noun}-${i}-${f.name}`
              return (
                <div key={f.name} className={f.wide ? 'md:col-span-2' : undefined}>
                  <label htmlFor={id} className={labelClass}>{f.label}</label>
                  <FieldInput field={f} id={id} value={item[f.name]} catalogs={catalogs} onChange={(v) => update(i, { [f.name]: v } as Partial<T>)} />
                </div>
              )
            })}
          </div>
        </fieldset>
      ))}
      <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />} disabled={items.length >= limit} onClick={() => onChange([...items, empty()])} className="self-start">
        {items.length >= limit ? `Máximo ${limit}` : `Agregar ${noun}`}
      </Button>
    </div>
  )
}
